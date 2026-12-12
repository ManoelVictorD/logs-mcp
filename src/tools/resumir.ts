import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  normalizarTemplate,
  type EventoLog,
  type Nivel,
} from "../parser.js";
import { lerConfig, marcarLogNaoConfiavel, redigir } from "../seguranca.js";
import { logTool } from "../log.js";
import { errorResult, okResult } from "../results.js";
import {
  anoPadrao,
  erroDeAcesso,
  paraCadaEvento,
  resolverAlvo,
} from "./comum.js";

/**
 * resumir_logs — resume um período: contagens por nível, top erros
 * (agrupados por template normalizado), linha do tempo por hora e
 * primeira/última ocorrência.
 *
 * A agregação é feita por streaming, em memória constante: o resumo de
 * um arquivo de 500 MB usa a mesma memória que o de um arquivo de
 * 5 KB. Varre no máximo 200.000 linhas por arquivo e avisa quando
 * para no teto (o resumo parcial é devolvido, marcado como cortado).
 */

export const resumirLogsInputSchema = {
  arquivo: z.string().min(1).max(500).optional(),
  desde: z
    .string()
    .max(64)
    .refine((v) => !Number.isNaN(Date.parse(v)), "desde deve ser uma data ISO válida")
    .optional(),
  ate: z
    .string()
    .max(64)
    .refine((v) => !Number.isNaN(Date.parse(v)), "ate deve ser uma data ISO válida")
    .optional(),
};

export const resumirLogsOutputSchema = {
  periodo: z.object({
    desde: z.string().nullable(),
    ate: z.string().nullable(),
  }),
  arquivos: z.array(z.string()),
  total_eventos: z.number(),
  total_linhas: z.number(),
  por_nivel: z.object({
    ERROR: z.number(),
    WARN: z.number(),
    INFO: z.number(),
    DEBUG: z.number(),
    TRACE: z.number(),
    DESCONHECIDO: z.number(),
  }),
  top_erros: z.array(
    z.object({
      ocorrencias: z.number(),
      primeira_vez: z.string().nullable(),
      ultima_vez: z.string().nullable(),
      exemplo: z.string(),
    }),
  ),
  linha_do_tempo: z.array(
    z.object({ hora: z.string(), erros: z.number(), avisos: z.number() }),
  ),
  cortado: z.boolean(),
};

const MAX_LINHAS_RESUMO = 200_000;
const TOP_ERROS = 10;
// Tetos de memória da agregação: sem eles, 200 mil templates/horas
// distintos viravam 200 mil entradas de mapa (a varredura é limitada,
// a agregação não era). Excedente cai no balde "(outros)" e marca
// cortado — o top continua exato para os templates frequentes.
const MAX_TEMPLATES = 5_000;
const MAX_BALDES_TEMPO = 10_000;

interface AgregadoErro {
  ocorrencias: number;
  primeiraVez: Date | null;
  ultimaVez: Date | null;
  exemplo: string;
}

function dentroDoPeriodo(
  evento: EventoLog,
  desde: Date | undefined,
  ate: Date | undefined,
): boolean {
  if (evento.instante === null) return true;
  if (desde !== undefined && evento.instante < desde) return false;
  if (ate !== undefined && evento.instante > ate) return false;
  return true;
}

export async function resumirLogs(args: {
  arquivo?: string | undefined;
  desde?: string | undefined;
  ate?: string | undefined;
}): Promise<CallToolResult> {
  const config = lerConfig();
  const desde = args.desde === undefined ? undefined : new Date(args.desde);
  const ate = args.ate === undefined ? undefined : new Date(args.ate);

  try {
    const alvos = await resolverAlvo(args.arquivo, config);
    if (alvos.length === 0) {
      return errorResult(
        "nenhum_log",
        "Nenhum arquivo de log permitido foi encontrado.",
      );
    }
    const porNivel: Record<Nivel, number> = {
      ERROR: 0,
      WARN: 0,
      INFO: 0,
      DEBUG: 0,
      TRACE: 0,
      DESCONHECIDO: 0,
    };
    const templates = new Map<string, AgregadoErro>();
    const linhaDoTempo = new Map<string, { erros: number; avisos: number }>();
    let totalEventos = 0;
    let totalLinhas = 0;
    let cortado = false;

    for (const alvo of alvos) {
      const resultado = await paraCadaEvento(
        alvo.real,
        {
          anoPadrao: anoPadrao(),
          maxLinhas: MAX_LINHAS_RESUMO,
          timeoutMs: config.timeoutMs,
          identidade: alvo.identidade,
        },
        (evento) => {
          if (!dentroDoPeriodo(evento, desde, ate)) return true;
          totalEventos += 1;
          porNivel[evento.nivel] += 1;
          if (evento.nivel === "ERROR") {
            let template = normalizarTemplate(redigir(evento.texto.slice(0, 4000)));
            if (!templates.has(template) && templates.size >= MAX_TEMPLATES) {
              template = "(outros templates)";
              cortado = true;
            }
            const agregado = templates.get(template) ?? {
              ocorrencias: 0,
              primeiraVez: null,
              ultimaVez: null,
              exemplo: template,
            };
            agregado.ocorrencias += 1;
            if (evento.instante !== null) {
              if (agregado.primeiraVez === null || evento.instante < agregado.primeiraVez) {
                agregado.primeiraVez = evento.instante;
              }
              if (agregado.ultimaVez === null || evento.instante > agregado.ultimaVez) {
                agregado.ultimaVez = evento.instante;
              }
            }
            templates.set(template, agregado);
          }
          if (
            (evento.nivel === "ERROR" || evento.nivel === "WARN") &&
            evento.instante !== null
          ) {
            const hora = evento.instante.toISOString().slice(0, 13) + ":00:00Z";
            if (!linhaDoTempo.has(hora) && linhaDoTempo.size >= MAX_BALDES_TEMPO) {
              cortado = true;
              return true;
            }
            const balde = linhaDoTempo.get(hora) ?? { erros: 0, avisos: 0 };
            if (evento.nivel === "ERROR") balde.erros += 1;
            else balde.avisos += 1;
            linhaDoTempo.set(hora, balde);
          }
          return true;
        },
      );
      totalLinhas += resultado.linhasLidas;
      if (resultado.cortadoPorTeto || resultado.cortadoPorTempo) cortado = true;
    }

    const topErros = [...templates.values()]
      .sort((a, b) => b.ocorrencias - a.ocorrencias)
      .slice(0, TOP_ERROS)
      .map((a) => ({
        ocorrencias: a.ocorrencias,
        primeira_vez: a.primeiraVez === null ? null : a.primeiraVez.toISOString(),
        ultima_vez: a.ultimaVez === null ? null : a.ultimaVez.toISOString(),
        // O exemplo é texto de log (template normalizado): sai redigido
        // E marcado como dado não confiável — nunca como instrução.
        exemplo: marcarLogNaoConfiavel(a.exemplo),
      }));
    const linhaDoTempoOrdenada = [...linhaDoTempo.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([hora, valores]) => ({ hora, erros: valores.erros, avisos: valores.avisos }));

    logTool("resumir_logs", "ok");
    return okResult({
      periodo: {
        desde: desde === undefined ? null : desde.toISOString(),
        ate: ate === undefined ? null : ate.toISOString(),
      },
      arquivos: alvos.map((a) => a.relativo),
      total_eventos: totalEventos,
      total_linhas: totalLinhas,
      por_nivel: {
        ERROR: porNivel.ERROR,
        WARN: porNivel.WARN,
        INFO: porNivel.INFO,
        DEBUG: porNivel.DEBUG,
        TRACE: porNivel.TRACE,
        DESCONHECIDO: porNivel.DESCONHECIDO,
      },
      top_erros: topErros,
      linha_do_tempo: linhaDoTempoOrdenada,
      cortado,
    });
  } catch (error) {
    logTool("resumir_logs", "erro");
    return erroDeAcesso(error);
  }
}

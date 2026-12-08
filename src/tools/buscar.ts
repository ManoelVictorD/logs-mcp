import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { NIVEIS, type EventoLog, type Nivel } from "../parser.js";
import { lerConfig } from "../seguranca.js";
import { logTool } from "../log.js";
import { errorResult, okResult } from "../results.js";
import {
  anoPadrao,
  erroDeAcesso,
  formatarEvento,
  paraCadaEvento,
  resolverAlvo,
} from "./comum.js";

/**
 * buscar_logs — busca por padrão e/ou nível, com janela de tempo e
 * contexto (linhas vizinhas).
 *
 * O padrão é texto simples por padrão; com `regex: true`, é uma
 * expressão regular (validada antes de usar — regex inválida é erro
 * claro, nunca exceção). A busca varre no máximo 100.000 linhas por
 * arquivo e devolve no máximo `limite` ocorrências, com o total
 * encontrado. Todo trecho devolvido é redigido.
 */

export const buscarLogsInputSchema = {
  arquivo: z.string().min(1).max(500).optional(),
  padrao: z.string().min(1).max(200).optional(),
  regex: z.boolean().optional(),
  nivel: z.enum(NIVEIS).optional(),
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
  contexto: z.number().int().min(0).max(5).optional(),
  limite: z.number().int().min(1).max(500).optional(),
};

export const buscarLogsOutputSchema = {
  ocorrencias: z.array(
    z.object({
      arquivo: z.string(),
      linha: z.number(),
      nivel: z.string(),
      instante: z.string().nullable(),
      texto: z.string(),
      contexto: z.boolean(),
    }),
  ),
  total_encontrado: z.number(),
  arquivos_varridos: z.number(),
  linhas_varridas: z.number(),
  cortado: z.boolean(),
};

const MAX_LINHAS_BUSCA = 100_000;

/**
 * Detecta quantificador aninhado (ex.: `(a+)+`, `(a*)*`, `a**`) — o
 * padrão clássico de ReDoS. Percorre o padrão com uma pilha: cada grupo
 * lembra se o conteúdo termina com quantificador; um quantificador
 * logo após outro quantificador, ou após um grupo que termina com
 * quantificador, é rejeitado. Classes `[...]` e escapes são tratados
 * como átomos simples. Padrões comuns (`\d+`, `(a|b)+`, `[a+]+`) passam.
 */
export function padraoTemQuantificadorAninhado(padrao: string): boolean {
  const pilha: boolean[] = [];
  let terminaComQuantificador: boolean = false;
  let i = 0;
  while (i < padrao.length) {
    const c = padrao[i];
    if (c === "\\") {
      // Escape: próximo caractere é literal.
      i += 2;
      terminaComQuantificador = false;
      continue;
    }
    if (c === "[") {
      // Classe: pula até o `]` (com `]` literal logo após `[` ou `[^`).
      i += 1;
      if (padrao[i] === "^") i += 1;
      if (padrao[i] === "]") i += 1;
      while (i < padrao.length && padrao[i] !== "]") i += 1;
      i += 1;
      terminaComQuantificador = false;
      continue;
    }
    if (c === "(") {
      pilha.push(terminaComQuantificador);
      terminaComQuantificador = false;
      i += 1;
      continue;
    }
    if (c === ")") {
      // O grupo como átomo termina com quantificador se o conteúdo terminava.
      const grupoTerminaComQuantificador: boolean = terminaComQuantificador;
      pilha.pop();
      terminaComQuantificador = grupoTerminaComQuantificador;
      i += 1;
      continue;
    }
    if (c === "+" || c === "*" || c === "?") {
      if (terminaComQuantificador) return true;
      terminaComQuantificador = true;
      i += 1;
      continue;
    }
    if (c === "{") {
      // Quantificador {n}, {n,} ou {n,m} — só se o próximo char for dígito ou vírgula.
      const proximo = padrao[i + 1];
      if (proximo !== undefined && /[0-9,]/.test(proximo)) {
        if (terminaComQuantificador) return true;
        terminaComQuantificador = true;
        while (i < padrao.length && padrao[i] !== "}") i += 1;
        i += 1;
        continue;
      }
      terminaComQuantificador = false;
      i += 1;
      continue;
    }
    // Qualquer outro átomo (|, ., ^, $, letra...) reinicia a sequência.
    terminaComQuantificador = false;
    i += 1;
  }
  return false;
}

function casaNivel(evento: EventoLog, nivel: Nivel | undefined): boolean {
  if (nivel === undefined) return true;
  return evento.nivel === nivel;
}

function casaTempo(
  evento: EventoLog,
  desde: Date | undefined,
  ate: Date | undefined,
): boolean {
  if (desde === undefined && ate === undefined) return true;
  // Evento sem timestamp não pode ser filtrado por tempo: ele entra
  // (fail-open aqui seria esconder erro; o filtro de tempo só restringe
  // eventos datados).
  if (evento.instante === null) return true;
  if (desde !== undefined && evento.instante < desde) return false;
  if (ate !== undefined && evento.instante > ate) return false;
  return true;
}

export async function buscarLogs(args: {
  arquivo?: string | undefined;
  padrao?: string | undefined;
  regex?: boolean | undefined;
  nivel?: Nivel | undefined;
  desde?: string | undefined;
  ate?: string | undefined;
  contexto?: number | undefined;
  limite?: number | undefined;
}): Promise<CallToolResult> {
  const config = lerConfig();
  const limite = Math.min(args.limite ?? 100, config.maxLinhasLeitura);
  const contexto = args.contexto ?? 0;
  if (args.padrao === undefined && args.nivel === undefined) {
    return errorResult(
      "argumento_invalido",
      "Informe padrao (texto a buscar) ou nivel (ERROR, WARN, INFO, DEBUG ou TRACE).",
    );
  }
  let testePadrao: ((texto: string) => boolean) | undefined;
  if (args.padrao !== undefined) {
    if (args.regex === true) {
      // ReDoS: quantificador aninhado (ex.: `(a+)+`) é rejeitado antes
      // de compilar — falha fechada, nunca compila padrão perigoso.
      if (padraoTemQuantificadorAninhado(args.padrao)) {
        return errorResult(
          "padrao_invalido",
          "A expressão regular tem quantificador aninhado (risco de ReDoS) e foi rejeitada.",
        );
      }
      let re: RegExp;
      try {
        re = new RegExp(args.padrao, "i");
      } catch {
        return errorResult(
          "padrao_invalido",
          "A expressão regular informada é inválida.",
        );
      }
      testePadrao = (texto) => re.test(texto);
    } else {
      const agulha = args.padrao.toLowerCase();
      testePadrao = (texto) => texto.toLowerCase().includes(agulha);
    }
  }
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
    const ocorrencias: {
      arquivo: string;
      linha: number;
      nivel: string;
      instante: string | null;
      texto: string;
      contexto: boolean;
    }[] = [];
    let totalEncontrado = 0;
    let linhasVaridas = 0;
    let cortado = false;

    for (const alvo of alvos) {
      if (totalEncontrado >= limite && contexto === 0) break;
      // Buffer de contexto: últimos `contexto` eventos + contador de
      // eventos "depois" que ainda faltam emitir.
      const anteriores: EventoLog[] = [];
      let depoisRestantes = 0;
      let pararArquivo = false;
      const resultado = await paraCadaEvento(
        alvo.real,
        {
          anoPadrao: anoPadrao(),
          maxLinhas: MAX_LINHAS_BUSCA,
          timeoutMs: config.timeoutMs,
        },
        (evento) => {
          if (pararArquivo) return false;
          const casa =
            casaNivel(evento, args.nivel) &&
            casaTempo(evento, desde, ate) &&
            (testePadrao === undefined || testePadrao(evento.texto));
          if (casa) {
            totalEncontrado += 1;
            if (ocorrencias.length < limite) {
              for (const anterior of anteriores) {
                ocorrencias.push({
                  ...formatarEvento(anterior),
                  arquivo: alvo.relativo,
                  contexto: true,
                });
              }
              anteriores.length = 0;
              ocorrencias.push({
                ...formatarEvento(evento),
                arquivo: alvo.relativo,
                contexto: false,
              });
              depoisRestantes = contexto;
            }
          } else if (depoisRestantes > 0) {
            if (ocorrencias.length < limite + contexto * 2) {
              ocorrencias.push({
                ...formatarEvento(evento),
                arquivo: alvo.relativo,
                contexto: true,
              });
            }
            depoisRestantes -= 1;
          } else if (contexto > 0) {
            anteriores.push(evento);
            if (anteriores.length > contexto) anteriores.shift();
          }
          if (totalEncontrado >= limite && depoisRestantes === 0) {
            pararArquivo = true;
            return false;
          }
          return true;
        },
      );
      linhasVaridas += resultado.linhasLidas;
      if (resultado.cortadoPorTeto || resultado.cortadoPorTempo) cortado = true;
    }

    // Ordena por arquivo e linha (o contexto pode ter embaralhado).
    ocorrencias.sort((a, b) =>
      a.arquivo === b.arquivo
        ? a.linha - b.linha
        : a.arquivo.localeCompare(b.arquivo),
    );
    // Aplica o teto de resposta: corta o texto excedente com aviso.
    const textoResposta = JSON.stringify(ocorrencias);
    if (textoResposta.length > config.maxRespostaCaracteres) {
      return okResult({
        ocorrencias: ocorrencias.slice(0, Math.max(1, Math.floor(ocorrencias.length / 2))),
        total_encontrado: totalEncontrado,
        arquivos_varridos: alvos.length,
        linhas_varridas: linhasVaridas,
        cortado: true,
      });
    }
    logTool("buscar_logs", "ok");
    return okResult({
      ocorrencias,
      total_encontrado: totalEncontrado,
      arquivos_varridos: alvos.length,
      linhas_varridas: linhasVaridas,
      cortado,
    });
  } catch (error) {
    logTool("buscar_logs", "erro");
    return erroDeAcesso(error);
  }
}

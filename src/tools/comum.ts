/**
 * Utilidades compartilhadas pelas tools.
 *
 * `paraCadaEvento` é o coração da leitura: percorre um arquivo de log
 * por streaming (nunca carrega o arquivo inteiro), agrupa eventos
 * multi-linha e chama o visitante para cada evento completo. O
 * visitante devolve `false` para parar a varredura (ex.: limite de
 * resultados atingido). Tetos de linhas e de tempo são aplicados aqui,
 * num só lugar — nenhuma tool lê arquivo sem eles.
 */

import { createInterface } from "node:readline";
import {
  abrirArquivoVerificado,
  ehContinuacao,
  parseLinha,
  type EventoLog,
} from "../parser.js";
import {
  ArquivoMuitoGrandeError,
  ArquivoNaoPermitidoError,
  lerConfig,
  listarArquivosPermitidos,
  marcarLogNaoConfiavel,
  redigir,
  resolverArquivo,
  type ConfigSeguranca,
  type IdentidadeArquivo,
} from "../seguranca.js";
import { errorResult } from "../results.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** Ano usado para timestamps syslog sem ano (ano da modificação do arquivo). */
export function anoPadrao(): number {
  return new Date().getFullYear();
}

export interface ResultadoPercurso {
  linhasLidas: number;
  cortadoPorTeto: boolean;
  cortadoPorTempo: boolean;
}

/**
 * Percorre os eventos de um arquivo por streaming. O visitante recebe
 * cada evento completo (já agrupado) e devolve `false` para encerrar.
 */
export async function paraCadaEvento(
  caminhoReal: string,
  opcoes: {
    anoPadrao: number;
    maxLinhas: number;
    timeoutMs: number;
    identidade?: IdentidadeArquivo;
  },
  visitar: (evento: EventoLog) => unknown,
): Promise<ResultadoPercurso> {
  const inicio = Date.now();
  let linhasLidas = 0;
  let cortadoPorTeto = false;
  let cortadoPorTempo = false;
  let parar = false;

  const handle = await abrirArquivoVerificado(caminhoReal, opcoes.identidade);
  const stream = handle.createReadStream({ encoding: "utf8", autoClose: true });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let pendente: EventoLog | null = null;
  const descarregar = (): boolean => {
    if (pendente === null) return true;
    const evento = pendente;
    pendente = null;
    return visitar(evento) !== false;
  };
  try {
    for await (const linha of rl) {
      linhasLidas += 1;
      if (linhasLidas > opcoes.maxLinhas) {
        cortadoPorTeto = true;
        break;
      }
      if (
        opcoes.timeoutMs > 0 &&
        linhasLidas % 1000 === 0 &&
        Date.now() - inicio > opcoes.timeoutMs
      ) {
        cortadoPorTempo = true;
        break;
      }
      const evento = parseLinha(linha, linhasLidas, opcoes.anoPadrao);
      if (
        pendente !== null &&
        evento.nivel === "DESCONHECIDO" &&
        ehContinuacao(evento.texto)
      ) {
        pendente.texto += `\n${evento.texto}`;
        pendente.linhas += 1;
      } else {
        if (!descarregar()) {
          parar = true;
          break;
        }
        pendente = evento;
      }
    }
  } finally {
    rl.close();
    stream.destroy();
  }
  if (!parar) descarregar();
  if (!cortadoPorTeto && !cortadoPorTempo && opcoes.timeoutMs > 0) {
    cortadoPorTempo = Date.now() - inicio > opcoes.timeoutMs;
  }
  return { linhasLidas, cortadoPorTeto, cortadoPorTempo };
}

/** Converte um erro de segurança em resultado MCP genérico (sem vazar caminho). */
export function erroDeAcesso(error: unknown): CallToolResult {
  if (error instanceof ArquivoMuitoGrandeError) {
    return errorResult(
      "arquivo_muito_grande",
      "O arquivo de log é maior que o limite permitido. Reduza o arquivo ou aumente LOGS_MCP_MAX_ARQUIVO_MB.",
    );
  }
  if (error instanceof ArquivoNaoPermitidoError) {
    return errorResult(
      "arquivo_nao_permitido",
      "Arquivo fora da lista de logs permitidos ou inexistente. Use listar_logs para ver os arquivos disponíveis.",
    );
  }
  return errorResult(
    "erro_interno",
    "Não foi possível concluir a operação. Tente novamente.",
  );
}

/**
 * Resolve o argumento `arquivo` de uma tool. Quando ausente, devolve
 * todos os arquivos permitidos (para tools que operam em vários logs).
 */
export async function resolverAlvo(
  arquivo: string | undefined,
  config: ConfigSeguranca = lerConfig(),
): Promise<
  { real: string; relativo: string; identidade: IdentidadeArquivo }[]
> {
  if (arquivo !== undefined) {
    const resolvido = await resolverArquivo(arquivo, config);
    return [
      {
        real: resolvido.real,
        relativo: resolvido.relativo,
        identidade: resolvido.identidade,
      },
    ];
  }
  const lista = await listarArquivosPermitidos(config);
  const saida: {
    real: string;
    relativo: string;
    identidade: IdentidadeArquivo;
  }[] = [];
  for (const item of lista) {
    try {
      const resolvido = await resolverArquivo(item.arquivo, config);
      saida.push({
        real: resolvido.real,
        relativo: resolvido.relativo,
        identidade: resolvido.identidade,
      });
    } catch {
      // Arquivo listado mas não resolvível: ignorado (fail-closed).
    }
  }
  return saida;
}

/** Formata um evento para a saída (sempre redigido e marcado como dado não confiável). */
export function formatarEvento(evento: EventoLog): {
  linha: number;
  nivel: string;
  instante: string | null;
  texto: string;
} {
  return {
    linha: evento.linha,
    nivel: evento.nivel,
    instante: evento.instante === null ? null : evento.instante.toISOString(),
    texto: marcarLogNaoConfiavel(redigir(evento.texto.slice(0, 8000)).slice(0, 4000)),
  };
}

/**
 * Parser de logs — transforma linhas brutas em eventos estruturados.
 *
 * Formatos reconhecidos (sem depender de um só):
 * - JSON por linha (JSONL): campos `level`/`lvl`/`nivel`, `msg`/
 *   `message`/`mensagem`, `time`/`timestamp`/`ts`.
 * - Texto com nível explícito: `ERROR`, `ERRO`, `WARN`, `AVISO`,
 *   `INFO`, `DEBUG`, `FATAL`, `CRITICAL`, `TRACE`.
 * - Texto com timestamp ISO-8601 (`2026-12-08T02:00:00Z`,
 *   `2026-12-08 02:00:00`), brasileiro (`08/12/2026 02:00:00`) ou
 *   syslog (`Dec  8 02:00:00`, ano inferido da modificação do arquivo).
 * - Linhas de acesso HTTP: status 5xx conta como ERROR, 4xx como WARN.
 * - Eventos multi-linha: stack traces e linhas de continuação (começam
 *   com espaço, `at ` ou `Caused by:`) pertencem ao evento anterior.
 *
 * O parser é defensivo (A10): linha malformada, JSON inválido ou
 * timestamp impossível nunca quebra a varredura — a linha vira um
 * evento de nível desconhecido com o texto bruto (redigido depois).
 */

import { constants as fsConstants, promises as fsPromises } from "node:fs";
import {
  ArquivoNaoPermitidoError,
  type IdentidadeArquivo,
} from "./seguranca.js";
import { once } from "node:events";
import { createInterface } from "node:readline";

export type NivelConhecido = "ERROR" | "WARN" | "INFO" | "DEBUG" | "TRACE";

export const NIVEIS: readonly [NivelConhecido, ...NivelConhecido[]] = [
  "ERROR",
  "WARN",
  "INFO",
  "DEBUG",
  "TRACE",
];

export type Nivel = NivelConhecido | "DESCONHECIDO";

/** Um evento de log: uma ou mais linhas físicas agrupadas. */
export interface EventoLog {
  /** Número da primeira linha física do evento (1-based). */
  linha: number;
  /** Quantas linhas físicas o evento ocupa. */
  linhas: number;
  /** Nível detectado (ou DESCONHECIDO). */
  nivel: Nivel;
  /** Instante detectado (ou null quando a linha não tem timestamp). */
  instante: Date | null;
  /** Texto completo do evento (linhas unidas por \n). */
  texto: string;
  /** Verdadeiro quando a linha original era JSON válido. */
  json: boolean;
}

const MAPA_NIVEL: Record<string, Nivel> = {
  ERROR: "ERROR",
  ERRO: "ERROR",
  FATAL: "ERROR",
  CRITICAL: "ERROR",
  CRIT: "ERROR",
  WARN: "WARN",
  WARNING: "WARN",
  AVISO: "WARN",
  INFO: "INFO",
  DEBUG: "DEBUG",
  TRACE: "TRACE",
};

const REGEX_NIVEL = /\b(ERROR|ERRO|FATAL|CRITICAL|CRIT|WARN|WARNING|AVISO|INFO|DEBUG|TRACE)\b/i;
const REGEX_ISO =
  /(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:?\d{2})?/;
const REGEX_BR = /(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2}):(\d{2})/;
const REGEX_SYSLOG =
  /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2}) (\d{2}):(\d{2}):(\d{2})\b/;
const MESES_SYSLOG: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};
const REGEX_HTTP_STATUS = /"\s(\d{3})\s\d+\s*"/;

/**
 * Monta uma data UTC só se TODOS os componentes forem reais: sem esta
 * conferência, 30/02 virava 02/03 e 99/99/2026 25:99:99 virava uma
 * data de 2034 (o Date "transborda" em silêncio) — o evento caía no
 * dia errado na linha do tempo e nos filtros desde/ate.
 */
function dataUtcValida(
  ano: number,
  mes: number,
  dia: number,
  hora: number,
  minuto: number,
  segundo: number,
  ms = 0,
): Date | null {
  if (
    mes < 0 || mes > 11 || dia < 1 || dia > 31 ||
    hora > 23 || minuto > 59 || segundo > 59
  ) {
    return null;
  }
  const data = new Date(Date.UTC(ano, mes, dia, hora, minuto, segundo, ms));
  if (
    data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes ||
    data.getUTCDate() !== dia || data.getUTCHours() !== hora ||
    data.getUTCMinutes() !== minuto || data.getUTCSeconds() !== segundo
  ) {
    return null;
  }
  return data;
}

/** Extrai o instante de uma linha, ou null quando não há timestamp. */
export function extrairInstante(linha: string, anoPadrao: number): Date | null {
  const iso = REGEX_ISO.exec(linha);
  if (iso !== null) {
    const base = dataUtcValida(
      Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]),
      Number(iso[4]), Number(iso[5]), Number(iso[6]),
      Number((iso[7] ?? "0").padEnd(3, "0")),
    );
    if (base === null) return null;
    // O deslocamento de fuso faz parte do instante: ignorá-lo (como
    // antes) deslocava todo log -03:00 em 3 horas.
    const fuso = iso[8];
    if (fuso === undefined || fuso === "Z") return base;
    const sinal = fuso.startsWith("-") ? -1 : 1;
    const digitos = fuso.slice(1).replace(":", "");
    const horasFuso = Number(digitos.slice(0, 2));
    const minutosFuso = Number(digitos.slice(2, 4));
    if (horasFuso > 14 || minutosFuso > 59) return null;
    return new Date(
      base.getTime() - sinal * (horasFuso * 60 + minutosFuso) * 60_000,
    );
  }
  const br = REGEX_BR.exec(linha);
  if (br !== null) {
    return dataUtcValida(
      Number(br[3]), Number(br[2]) - 1, Number(br[1]),
      Number(br[4]), Number(br[5]), Number(br[6]),
    );
  }
  const syslog = REGEX_SYSLOG.exec(linha);
  if (syslog !== null) {
    const nomeMes = syslog[1];
    if (nomeMes === undefined) return null;
    const mes = MESES_SYSLOG[nomeMes];
    if (mes !== undefined) {
      return dataUtcValida(
        anoPadrao, mes, Number(syslog[2]),
        Number(syslog[3]), Number(syslog[4]), Number(syslog[5]),
      );
    }
  }
  return null;
}

/** Detecta o nível de uma linha de texto (sem JSON). */
export function detectarNivelTexto(linha: string): Nivel {
  const achado = REGEX_NIVEL.exec(linha);
  if (achado !== null) {
    const bruto = achado[1];
    if (bruto !== undefined) {
      const nivel = MAPA_NIVEL[bruto.toUpperCase()];
      if (nivel !== undefined) return nivel;
    }
  }
  const http = REGEX_HTTP_STATUS.exec(linha);
  if (http !== null) {
    const status = Number(http[1]);
    // 999 não é status HTTP: não classifica como erro nem como info.
    if (status < 100 || status > 599) return "DESCONHECIDO";
    if (status >= 500) return "ERROR";
    if (status >= 400) return "WARN";
    return "INFO";
  }
  return "DESCONHECIDO";
}

interface LinhaJson {
  level?: unknown;
  lvl?: unknown;
  nivel?: unknown;
  msg?: unknown;
  message?: unknown;
  mensagem?: unknown;
  time?: unknown;
  timestamp?: unknown;
  ts?: unknown;
}

// Níveis numéricos do pino/bunyan: 10 trace … 60 fatal.
const MAPA_NIVEL_NUMERICO: Record<number, Nivel> = {
  10: "TRACE",
  20: "DEBUG",
  30: "INFO",
  40: "WARN",
  50: "ERROR",
  60: "ERROR",
};

function nivelDeJson(obj: LinhaJson): Nivel {
  const bruto = obj.level ?? obj.lvl ?? obj.nivel;
  if (typeof bruto === "number") {
    return MAPA_NIVEL_NUMERICO[bruto] ?? "DESCONHECIDO";
  }
  if (typeof bruto === "string") {
    const nivel = MAPA_NIVEL[bruto.toUpperCase()];
    if (nivel !== undefined) return nivel;
    const numerico = MAPA_NIVEL_NUMERICO[Number(bruto)];
    if (numerico !== undefined) return numerico;
  }
  return "DESCONHECIDO";
}

function instanteDeJson(obj: LinhaJson): Date | null {
  const bruto = obj.time ?? obj.timestamp ?? obj.ts;
  if (typeof bruto === "string" || typeof bruto === "number") {
    const data = new Date(bruto);
    if (!Number.isNaN(data.getTime())) return data;
  }
  return null;
}

/** Uma linha é continuação do evento anterior (stack trace etc.). */
export function ehContinuacao(linha: string): boolean {
  if (linha.length === 0) return false;
  if (/^\s/.test(linha)) return true;
  const limpa = linha.trimStart();
  return (
    limpa.startsWith("at ") ||
    limpa.startsWith("Caused by:") ||
    limpa.startsWith("... ")
  );
}

/**
 * Converte uma linha física em evento (ainda sem agrupar continuações).
 * JSON válido vira evento `json: true` com a mensagem extraída.
 */
export function parseLinha(
  linha: string,
  numero: number,
  anoPadrao: number,
): EventoLog {
  const cortada = linha.trimEnd();
  if (cortada.startsWith("{")) {
    try {
      const bruto = JSON.parse(cortada) as unknown;
      if (typeof bruto === "object" && bruto !== null) {
        const obj = bruto as LinhaJson;
        const mensagem = obj.msg ?? obj.message ?? obj.mensagem;
        return {
          linha: numero,
          linhas: 1,
          nivel: nivelDeJson(obj),
          instante: instanteDeJson(obj) ?? extrairInstante(cortada, anoPadrao),
          texto:
            typeof mensagem === "string" && mensagem.length > 0
              ? mensagem
              : cortada,
          json: true,
        };
      }
    } catch {
      // JSON inválido: cai para o parser de texto abaixo.
    }
  }
  return {
    linha: numero,
    linhas: 1,
    nivel: detectarNivelTexto(cortada),
    instante: extrairInstante(cortada, anoPadrao),
    texto: cortada,
    json: false,
  };
}

/**
 * Agrupa eventos: linhas de continuação são anexadas ao evento anterior.
 * O nível do evento é o nível da primeira linha.
 */
export function agruparEventos(eventos: EventoLog[]): EventoLog[] {
  const saida: EventoLog[] = [];
  for (const evento of eventos) {
    const anterior = saida[saida.length - 1];
    if (
      anterior !== undefined &&
      evento.nivel === "DESCONHECIDO" &&
      ehContinuacao(evento.texto)
    ) {
      anterior.texto += `\n${evento.texto}`;
      anterior.linhas += 1;
    } else {
      saida.push({ ...evento });
    }
  }
  return saida;
}

// ---------------------------------------------------------------------------
// Leitura por streaming (nunca carrega o arquivo inteiro na memória)
// ---------------------------------------------------------------------------

export interface ResultadoVarredura {
  eventos: EventoLog[];
  /** Total de linhas físicas lidas. */
  linhasLidas: number;
  /** Verdadeiro quando a varredura parou no teto de linhas. */
  cortadoPorTeto: boolean;
  /** Verdadeiro quando a varredura parou no timeout. */
  cortadoPorTempo: boolean;
}

export interface OpcoesVarredura {
  /** Ano usado para timestamps syslog sem ano. */
  anoPadrao: number;
  /** Máximo de linhas físicas a ler (teto de segurança). */
  maxLinhas: number;
  /** Prazo em ms; 0 = sem timeout (o chamador usa comTimeout). */
  timeoutMs: number;
  /** Pula linhas antes de começar a coletar (paginação). */
  pular?: number;
  /** Para de coletar após N eventos (0 = sem limite de eventos). */
  maxEventos?: number;
  /** Filtro opcional aplicado a cada evento agrupado. */
  filtrar?: (evento: EventoLog) => boolean;
  /** Identidade conferida na abertura (anti-TOCTOU). */
  identidade?: IdentidadeArquivo;
}

/**
 * Abre o arquivo e, havendo identidade esperada, confere dev+ino do
 * descritor aberto: se o caminho foi trocado (symlink para fora)
 * entre a resolução e a leitura, a abertura é recusada.
 */
export async function abrirArquivoVerificado(
  caminhoReal: string,
  identidade?: IdentidadeArquivo,
): Promise<import("node:fs").promises.FileHandle> {
  // O_NONBLOCK + O_NOFOLLOW: FIFO não trava e symlink trocado não é
  // seguido (14/12). Não-regular é recusado sempre, com ou sem identidade.
  const handle = await fsPromises.open(
    caminhoReal,
    fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK,
  );
  const stat = await handle.stat();
  if (
    !stat.isFile() ||
    (identidade !== undefined && (stat.dev !== identidade.dev || stat.ino !== identidade.ino))
  ) {
    await handle.close().catch(() => undefined); // fechamento de descarte: o erro que importa é o ArquivoNaoPermitidoError lançado logo abaixo (ESP-17, 2026-12-29)
    throw new ArquivoNaoPermitidoError();
  }
  return handle;
}

/**
 * Lê um arquivo de log por streaming e devolve os eventos. A leitura
 * usa `readline` sobre o stream: arquivo de 500 MB nunca vai inteiro
 * para a memória. O timeout é aplicado pelo chamador (`comTimeout`).
 */
export async function varrerArquivo(
  caminhoReal: string,
  opcoes: OpcoesVarredura,
): Promise<ResultadoVarredura> {
  const eventos: EventoLog[] = [];
  let linhasLidas = 0;
  let cortadoPorTeto = false;
  const inicio = Date.now();
  const pular = opcoes.pular ?? 0;
  const maxEventos = opcoes.maxEventos ?? 0;

  const handle = await abrirArquivoVerificado(caminhoReal, opcoes.identidade);
  const stream = handle.createReadStream({ encoding: "utf8", autoClose: true });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let pendente: EventoLog | null = null;
  // Titular mutável (o verificador de tipos não acompanha atribuição
  // dentro de closures; o objeto contorna essa limitação).
  const estado = { parar: false };
  // O limite de eventos conta eventos AGRUPADOS (um stack trace é um
  // evento só), não linhas físicas — senão um `limite: 2` devolveria
  // um evento quando o primeiro tem continuação.
  const descarregar = (): void => {
    if (pendente === null) return;
    const evento = pendente;
    pendente = null;
    if (opcoes.filtrar === undefined || opcoes.filtrar(evento)) {
      eventos.push(evento);
    }
    if (maxEventos > 0 && eventos.length >= maxEventos) estado.parar = true;
  };
  try {
    for await (const linha of rl) {
      linhasLidas += 1;
      if (linhasLidas > opcoes.maxLinhas) {
        cortadoPorTeto = true;
        break;
      }
      if (opcoes.timeoutMs > 0 && Date.now() - inicio > opcoes.timeoutMs) {
        break;
      }
      if (linhasLidas <= pular) continue;
      const evento = parseLinha(linha, linhasLidas, opcoes.anoPadrao);
      if (
        pendente !== null &&
        evento.nivel === "DESCONHECIDO" &&
        ehContinuacao(evento.texto)
      ) {
        pendente.texto += `\n${evento.texto}`;
        pendente.linhas += 1;
      } else {
        descarregar();
        if (estado.parar) break;
        pendente = evento;
      }
    }
  } finally {
    rl.close();
    stream.destroy();
  }
  if (!estado.parar) descarregar();
  const cortadoPorTempo =
    !cortadoPorTeto &&
    opcoes.timeoutMs > 0 &&
    Date.now() - inicio > opcoes.timeoutMs;
  return {
    eventos,
    linhasLidas,
    cortadoPorTeto,
    cortadoPorTempo,
  };
}

/**
 * Conta as linhas de um arquivo por streaming (sem carregar o arquivo).
 * Retorna -1 se a contagem falhar.
 */
export async function contarLinhas(
  caminhoReal: string,
  identidade?: IdentidadeArquivo,
): Promise<number> {
  let total = 0;
  try {
    const handle = await abrirArquivoVerificado(caminhoReal, identidade);
    const stream = handle.createReadStream({ encoding: "utf8", autoClose: true });
    const rl = createInterface({ input: stream, crlfDelay: Infinity });
    rl.on("line", () => {
      total += 1;
      if (total > 10_000_000) rl.close();
    });
    await once(rl, "close");
    stream.destroy();
  } catch {
    return -1;
  }
  return total;
}

/**
 * Normaliza um texto de erro num "template": números, UUIDs, IPs,
 * caminhos, hex e trechos entre aspas viram marcadores. Erros iguais
 * com valores diferentes caem no mesmo template — é o que permite o
 * "top erros" do resumo.
 */
export function normalizarTemplate(texto: string): string {
  const primeira = texto.split("\n")[0] ?? "";
  return primeira
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "{uuid}")
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, "{ip}")
    .replace(/\b0x[0-9a-f]+\b/gi, "{hex}")
    .replace(/(["'])(?:(?!\1).){0,80}\1/g, "{texto}")
    .replace(/\/[^\s:;,)"']+/g, "{caminho}")
    .replace(/\b\d+\b/g, "{n}")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

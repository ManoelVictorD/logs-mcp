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
 * Detecta padrão com risco de ReDoS (backtracking catastrófico):
 * - quantificador sobre grupo que já termina com quantificador
 *   (`(a+)+`, `([a-z]+)*`);
 * - quantificador sobre grupo com alternativas ambíguas — uma é
 *   prefixo da outra, compartilham o início ou podem casar vazio
 *   (`(a|aa)+`, `(a|a?)+`): era o bypass da auditoria de 12/12, o
 *   detector antigo só olhava quantificador aninhado e `(a|aa)+$`
 *   travava a busca numa linha hostil de 38 "a"s;
 * - átomos quantificados adjacentes que casam o mesmo texto
 *   (`a*a*`, `.*.*`, `\\d+\\d+`);
 * - retro-referência (`\\1`), que força backtracking.
 * Quantificador preguiçoso (`a+?`) NÃO é aninhado e passa.
 * Classes `[...]` e escapes são átomos. Padrões comuns (`\\d+`,
 * `(a|b)+`, `(foo|bar)+`, `[a+]+`) passam.
 */
interface QuadroGrupo {
  alternativas: string[];
  atual: string;
  temQuantificador: boolean;
  inicio: number;
  quantificadoAnterior: string | null;
  fimAnterior: number;
}

function alternativasAmbiguas(alternativas: string[]): boolean {
  if (alternativas.length < 2) return false;
  for (const alt of alternativas) {
    if (alt.length === 0) return true;
    // Alternativa que começa com classe/curinga pode casar o mesmo
    // início que outra qualquer: ambígua sob repetição.
    if (/^(\[|\\[dwsDWS]|\.)/.test(alt)) return true;
  }
  for (let i = 0; i < alternativas.length; i += 1) {
    for (let j = 0; j < alternativas.length; j += 1) {
      if (i === j) continue;
      const a = alternativas[i] as string;
      const b = alternativas[j] as string;
      if (b.startsWith(a)) return true;
      if (a[0] === b[0]) return true;
    }
  }
  return false;
}

export function padraoTemQuantificadorAninhado(padrao: string): boolean {
  const pilha: QuadroGrupo[] = [
    {
      alternativas: [],
      atual: "",
      temQuantificador: false,
      inicio: 0,
      quantificadoAnterior: null,
      fimAnterior: -1,
    },
  ];
  let terminaComQuantificador = false;
  let ultimoAtomoQuantificado: string | null = null;
  let fimUltimoQuantificado = -1;
  let ultimoAtomo: string | null = null;
  let i = 0;
  const quadro = (): QuadroGrupo => pilha[pilha.length - 1] as QuadroGrupo;
  const registrarAtomo = (atomo: string, inicio: number): void => {
    // Adjacência é posicional: só é "a*a*" se o segundo átomo começa
    // exatamente onde o quantificador anterior terminou — sem isso,
    // "(\\d{4})-(\\d{2})" era falso positivo.
    if (inicio !== fimUltimoQuantificado) ultimoAtomoQuantificado = null;
    quadro().atual += atomo;
    ultimoAtomo = atomo;
    terminaComQuantificador = false;
  };
  while (i < padrao.length) {
    const c = padrao[i] as string;
    if (c === "\\") {
      const proximo = padrao[i + 1] ?? "";
      if (/[1-9]/.test(proximo)) return true; // retro-referência
      registrarAtomo(padrao.slice(i, i + 2), i);
      i += 2;
      continue;
    }
    if (c === "[") {
      let j = i + 1;
      if (padrao[j] === "^") j += 1;
      if (padrao[j] === "]") j += 1;
      while (j < padrao.length && padrao[j] !== "]") j += 1;
      registrarAtomo(padrao.slice(i, j + 1), i);
      i = j + 1;
      continue;
    }
    if (c === "(") {
      quadro().atual += "(";
      pilha.push({
        alternativas: [],
        atual: "",
        temQuantificador: false,
        inicio: i,
        quantificadoAnterior: ultimoAtomoQuantificado,
        fimAnterior: fimUltimoQuantificado,
      });
      terminaComQuantificador = false;
      ultimoAtomo = null;
      i += 1;
      // Grupo não-capturante/nomeado/lookahead: pula o prefixo ?: ?= ?! ?<nome>
      if (padrao[i] === "?") {
        i += 1;
        if (padrao[i] === "<") {
          while (i < padrao.length && padrao[i] !== ">") i += 1;
          i += 1;
        } else if (padrao[i] !== undefined && ":?=!".includes(padrao[i] as string)) {
          i += 1;
        }
      }
      continue;
    }
    if (c === "|") {
      const q = quadro();
      q.alternativas.push(q.atual);
      q.atual = "";
      terminaComQuantificador = false;
      ultimoAtomo = null;
      ultimoAtomoQuantificado = null;
      i += 1;
      continue;
    }
    if (c === ")") {
      const q = pilha.length > 1 ? (pilha.pop() as QuadroGrupo) : quadro();
      const alternativas = [...q.alternativas, q.atual];
      const grupoPerigoso =
        q.temQuantificador || alternativasAmbiguas(alternativas);
      quadro().atual += ")";
      // O grupo vira um átomo; se o próximo símbolo o quantifica e o
      // conteúdo é perigoso, é ReDoS.
      const proximo = padrao[i + 1] ?? "";
      const quantificaGrupo =
        proximo === "+" || proximo === "*" || proximo === "?" ||
        (proximo === "{" && /[0-9,]/.test(padrao[i + 2] ?? ""));
      if (grupoPerigoso && quantificaGrupo) return true;
      terminaComQuantificador = q.temQuantificador;
      ultimoAtomo = "(grupo)";
      ultimoAtomoQuantificado =
        q.inicio === q.fimAnterior ? q.quantificadoAnterior : null;
      fimUltimoQuantificado = q.fimAnterior;
      i += 1;
      continue;
    }
    if (c === "+" || c === "*" || c === "?" || c === "{") {
      let quantificador = c;
      if (c === "{") {
        const proximo = padrao[i + 1];
        if (proximo === undefined || !/[0-9,]/.test(proximo)) {
          registrarAtomo(c, i);
          i += 1;
          continue;
        }
        let j = i;
        while (j < padrao.length && padrao[j] !== "}") j += 1;
        quantificador = padrao.slice(i, j + 1);
        i = j + 1;
      } else {
        i += 1;
      }
      // `a+?` / `a*?` / `a??`: o "?" logo após quantificador é o
      // modificador preguiçoso, não um segundo quantificador.
      if (c === "?" && terminaComQuantificador) {
        fimUltimoQuantificado = i;
        continue;
      }
      if (terminaComQuantificador) return true;
      if (ultimoAtomo !== null && ultimoAtomo === ultimoAtomoQuantificado) {
        return true;
      }
      ultimoAtomoQuantificado = ultimoAtomo;
      fimUltimoQuantificado = i;
      terminaComQuantificador = true;
      quadro().temQuantificador = true;
      quadro().atual += quantificador;
      continue;
    }
    if (c === "^" || c === "$") {
      quadro().atual += c;
      terminaComQuantificador = false;
      ultimoAtomo = null;
      i += 1;
      continue;
    }
    registrarAtomo(c, i);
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
  if (args.padrao !== undefined && args.padrao.length > 200) {
    return errorResult(
      "padrao_invalido",
      "O padrão de busca é longo demais (máximo de 200 caracteres).",
    );
  }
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
      // Teto de texto por teste: linha gigante não vira superfície
      // de backtracking (o trecho exibido também é cortado em 4.000).
      testePadrao = (texto) => re.test(texto.slice(0, 4000));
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

    let coletadas = 0;
    for (const alvo of alvos) {
      // Buffer de contexto: últimos `contexto` eventos + contador de
      // eventos "depois" que ainda faltam emitir.
      const anteriores: EventoLog[] = [];
      let depoisRestantes = 0;
      const resultado = await paraCadaEvento(
        alvo.real,
        {
          anoPadrao: anoPadrao(),
          maxLinhas: MAX_LINHAS_BUSCA,
          timeoutMs: config.timeoutMs,
          identidade: alvo.identidade,
        },
        (evento) => {
          const casa =
            casaNivel(evento, args.nivel) &&
            casaTempo(evento, desde, ate) &&
            (testePadrao === undefined || testePadrao(evento.texto));
          if (casa) {
            totalEncontrado += 1;
            if (coletadas < limite) {
              coletadas += 1;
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
          // Não para no limite: total_encontrado é o total REAL da
          // varredura (teto de linhas/tempo protege o custo) e
          // cortado diz se alguma ocorrência ficou de fora.
          return true;
        },
      );
      linhasVaridas += resultado.linhasLidas;
      if (resultado.cortadoPorTeto || resultado.cortadoPorTempo) cortado = true;
    }
    if (totalEncontrado > coletadas) cortado = true;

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

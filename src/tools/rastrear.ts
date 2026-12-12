import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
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
 * rastrear_id — segue um ID de correlação/requisição pelos logs.
 *
 * O ID pode ser um request-id, trace-id, correlation-id ou qualquer
 * identificador que a aplicação grava em várias linhas (ex.: o mesmo
 * `req-abc123` no log da API, do worker e do gateway). A tool busca o
 * ID em todos os arquivos permitidos (ou num só) e devolve as
 * ocorrências em ordem de tempo — é o que permite reconstruir o que
 * aconteceu com UMA requisição do início ao fim.
 *
 * O ID é validado (só letras, números, `.`, `_` e `-`, de 3 a 128
 * caracteres): nada de regex, nada de padrão arbitrário — o ID é
 * tratado como texto literal, nunca como expressão.
 */

export const rastrearIdInputSchema = {
  id: z
    .string()
    .min(3)
    .max(128)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
      "O ID deve ter só letras, números, ponto, underline e hífen.",
    ),
  arquivo: z.string().min(1).max(500).optional(),
  limite: z.number().int().min(1).max(500).optional(),
};

export const rastrearIdOutputSchema = {
  id: z.string(),
  ocorrencias: z.array(
    z.object({
      arquivo: z.string(),
      linha: z.number(),
      nivel: z.string(),
      instante: z.string().nullable(),
      texto: z.string(),
    }),
  ),
  total_encontrado: z.number(),
  arquivos_varridos: z.number(),
  cortado: z.boolean(),
};

const MAX_LINHAS_RASTREAR = 100_000;

export async function rastrearId(args: {
  id: string;
  arquivo?: string | undefined;
  limite?: number | undefined;
}): Promise<CallToolResult> {
  const config = lerConfig();
  const limite = Math.min(args.limite ?? 100, config.maxLinhasLeitura);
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
    }[] = [];
    let totalEncontrado = 0;
    let cortado = false;

    for (const alvo of alvos) {
      const resultado = await paraCadaEvento(
        alvo.real,
        {
          anoPadrao: anoPadrao(),
          maxLinhas: MAX_LINHAS_RASTREAR,
          timeoutMs: config.timeoutMs,
          identidade: alvo.identidade,
        },
        (evento) => {
          if (!evento.texto.includes(args.id)) return true;
          totalEncontrado += 1;
          if (ocorrencias.length < limite) {
            ocorrencias.push({
              ...formatarEvento(evento),
              arquivo: alvo.relativo,
            });
          }
          // Conta o total real; só coleta até o limite.
          return true;
        },
      );
      if (resultado.cortadoPorTeto || resultado.cortadoPorTempo) cortado = true;
    }
    if (totalEncontrado > ocorrencias.length) cortado = true;

    // Ordem de tempo (evento sem timestamp vai para o fim).
    ocorrencias.sort((a, b) => {
      if (a.instante === null && b.instante === null) return a.linha - b.linha;
      if (a.instante === null) return 1;
      if (b.instante === null) return -1;
      const cmp = a.instante.localeCompare(b.instante);
      return cmp !== 0 ? cmp : a.linha - b.linha;
    });
    logTool("rastrear_id", "ok");
    return okResult({
      id: args.id,
      ocorrencias,
      total_encontrado: totalEncontrado,
      arquivos_varridos: alvos.length,
      cortado,
    });
  } catch (error) {
    logTool("rastrear_id", "erro");
    return erroDeAcesso(error);
  }
}

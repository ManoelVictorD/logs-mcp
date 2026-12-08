import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { contarLinhas } from "../parser.js";
import { lerConfig, listarArquivosPermitidos, resolverArquivo } from "../seguranca.js";
import { logTool } from "../log.js";
import { errorResult, okResult } from "../results.js";

/**
 * listar_logs — lista os arquivos de log permitidos.
 *
 * Devolve só o nome relativo (usável nas outras tools), o tamanho, a
 * data de modificação e a contagem de linhas. Nunca devolve caminho
 * absoluto: o caminho interno não vaza para o agente (A8).
 */

export const listarLogsInputSchema = {};

export const listarLogsOutputSchema = {
  arquivos: z.array(
    z.object({
      arquivo: z.string(),
      tamanho_bytes: z.number(),
      linhas: z.number().nullable(),
      modificado_em: z.string(),
    }),
  ),
  total: z.number(),
};

export async function listarLogs(): Promise<CallToolResult> {
  const config = lerConfig();
  try {
    const lista = await listarArquivosPermitidos(config);
    const arquivos: {
      arquivo: string;
      tamanho_bytes: number;
      linhas: number | null;
      modificado_em: string;
    }[] = [];
    for (const item of lista) {
      // Contar linhas de arquivo grande demais atrasa a resposta:
      // acima de 10 MB, a contagem fica para a leitura.
      let linhas: number | null = null;
      if (item.tamanhoBytes <= 10 * 1024 * 1024) {
        const resolvido = await resolverArquivo(item.arquivo, config);
        const total = await contarLinhas(resolvido.real);
        linhas = total < 0 ? null : total;
      }
      arquivos.push({
        arquivo: item.arquivo,
        tamanho_bytes: item.tamanhoBytes,
        linhas,
        modificado_em: item.modificadoEm,
      });
    }
    logTool("listar_logs", "ok");
    return okResult({ arquivos, total: arquivos.length });
  } catch {
    logTool("listar_logs", "erro");
    return errorResult(
      "erro_interno",
      "Não foi possível listar os logs. Tente novamente.",
    );
  }
}

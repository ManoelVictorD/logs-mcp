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
    }[] = lista.map((item) => ({
      arquivo: item.arquivo,
      tamanho_bytes: item.tamanhoBytes,
      linhas: null,
      modificado_em: item.modificadoEm,
    }));
    // Contagem de linhas em paralelo (8 por vez) e com prazo: contar
    // em série, arquivo por arquivo, fazia a listagem de 22 arquivos
    // de 1 MB levar ~0,6 s — e um arquivo que some no meio derrubava
    // a lista inteira. Acima de 10 MB ou passado o prazo, linhas=null.
    const prazo = Date.now() + config.timeoutMs;
    let proximo = 0;
    const trabalhador = async (): Promise<void> => {
      while (proximo < lista.length) {
        const indice = proximo;
        proximo += 1;
        const item = lista[indice];
        const destino = arquivos[indice];
        if (item === undefined || destino === undefined) continue;
        if (item.tamanhoBytes > 10 * 1024 * 1024) continue;
        if (Date.now() > prazo) continue;
        try {
          const resolvido = await resolverArquivo(item.arquivo, config);
          const total = await contarLinhas(
            resolvido.real,
            resolvido.identidade,
          );
          destino.linhas = total < 0 ? null : total;
        } catch {
          destino.linhas = null;
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(8, lista.length) }, () => trabalhador()),
    );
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

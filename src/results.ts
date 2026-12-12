import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { lerConfig, limitarResposta } from "./seguranca.js";

/**
 * Erro de uma tool: a tool nunca estoura exceção sem contexto — o erro
 * vira um resultado estruturado `{erro, detalhe}` com `isError: true`.
 * O detalhe é SEMPRE genérico: nunca contém caminho interno, stack
 * trace ou trecho de log.
 */
export function errorResult(erro: string, detalhe: string): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({ erro, detalhe }, null, 2),
      },
    ],
    isError: true,
  };
}

/**
 * Resultado de sucesso: o mesmo dado vai em texto (para qualquer
 * cliente) e em `structuredContent` (para clientes que leem o JSON
 * tipado, validado contra o `outputSchema` da tool).
 *
 * O teto configurado (`LOGS_MCP_MAX_RESPOSTA_CARACTERES`, padrão
 * 100.000) vale para os DOIS canais: antes o texto era cortado mas o
 * `structuredContent` seguia inteiro (2,1 MB com teto de 1.000 na
 * auditoria de 12/12) — o limite era só decorativo para quem lê o
 * canal tipado. Acima do teto, as listas são reduzidas pela metade
 * (e `cortado` vira true, quando o campo existe) até caber; o texto
 * sai do mesmo dado já reduzido, então os canais nunca divergem.
 */
function reduzirParaTeto(
  data: Record<string, unknown>,
  teto: number,
): Record<string, unknown> {
  let atual = data;
  const tamanho = (valor: unknown): number => JSON.stringify(valor).length;
  while (tamanho(atual) > teto) {
    // Acha a maior lista do objeto (um nível: ocorrencias/linhas/...).
    let maiorChave: string | null = null;
    let maiorTamanho = 1;
    for (const [chave, valor] of Object.entries(atual)) {
      if (Array.isArray(valor) && valor.length > maiorTamanho) {
        maiorChave = chave;
        maiorTamanho = valor.length;
      }
    }
    if (maiorChave === null) break;
    const lista = atual[maiorChave] as unknown[];
    atual = {
      ...atual,
      [maiorChave]: lista.slice(0, Math.max(1, Math.floor(lista.length / 2))),
      ...("cortado" in atual ? { cortado: true } : {}),
    };
    if (lista.length <= 1) break;
  }
  return atual;
}

export function okResult(data: Record<string, unknown>): CallToolResult {
  const teto = lerConfig().maxRespostaCaracteres;
  const reduzido = reduzirParaTeto(data, teto);
  const texto = JSON.stringify(reduzido, null, 2);
  const { texto: textoLimitado } = limitarResposta(texto, teto);
  return {
    content: [
      {
        type: "text",
        text: textoLimitado,
      },
    ],
    structuredContent: reduzido,
  };
}

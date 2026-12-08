import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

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
 */
export function okResult(data: Record<string, unknown>): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(data, null, 2),
      },
    ],
    structuredContent: data,
  };
}

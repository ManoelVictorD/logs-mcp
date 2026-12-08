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
 * O canal de texto é cortado no teto configurado
 * (`LOGS_MCP_MAX_RESPOSTA_CARACTERES`, padrão 100.000): nenhuma tool
 * devolve texto maior que o teto — o corte vem com o aviso
 * "[resposta cortada no limite de tamanho]". O `structuredContent`
 * segue completo (é o canal tipado; o cliente que o lê aplica o
 * próprio limite).
 */
export function okResult(data: Record<string, unknown>): CallToolResult {
  const texto = JSON.stringify(data, null, 2);
  const { texto: textoLimitado } = limitarResposta(
    texto,
    lerConfig().maxRespostaCaracteres,
  );
  return {
    content: [
      {
        type: "text",
        text: textoLimitado,
      },
    ],
    structuredContent: data,
  };
}

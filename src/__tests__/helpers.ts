import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Log de exemplo determinístico usado pelos testes. */
export const LOG_EXEMPLO = `2026-12-08T10:00:00.000Z INFO  [api] servidor iniciado
2026-12-08T10:01:00.000Z ERROR [api] ECONNREFUSED: connect ECONNREFUSED 127.0.0.1:5432
    at TCPConnectWrap.afterConnect (node:net:1495:16)
2026-12-08T10:02:00.000Z WARN  [api] resposta lenta: 3200ms
2026-12-08T10:02:30.000Z ERROR [api] ECONNREFUSED: connect ECONNREFUSED 127.0.0.1:5432
2026-12-08T10:03:00.000Z INFO  [api] GET /health 200 3ms (req-teste-123)
2026-12-08T10:04:00.000Z INFO  [api] GET /pedidos 200 95ms (req-teste-123)
`;

export const LOG_PAGAMENTO = `2026-12-08T10:05:00.000Z INFO  [pagamento] cobrança Pix criada: txid=TXID-EXEMPLO-0001 (req-teste-123)
2026-12-08T10:06:00.000Z ERROR [pagamento] Pix timeout: tempo esgotado aguardando confirmação do PSP para TXID-EXEMPLO-0001 (req-teste-123)
2026-12-08T10:07:00.000Z INFO  [pagamento] cobrança Pix criada: txid=TXID-EXEMPLO-0002
`;

/**
 * Cria um diretório temporário com logs de exemplo e aponta
 * LOGS_MCP_DIRS para ele. Devolve o diretório (para limpeza).
 */
export function criarDirLogs(): string {
  const dir = mkdtempSync(join(tmpdir(), "logs-mcp-teste-"));
  writeFileSync(join(dir, "app.log"), LOG_EXEMPLO);
  writeFileSync(join(dir, "pagamento.log"), LOG_PAGAMENTO);
  mkdirSync(join(dir, "sub"));
  writeFileSync(
    join(dir, "sub", "worker.log"),
    "2026-12-08T10:00:00.000Z INFO  [worker] fila processada: 12 itens\n",
  );
  process.env.LOGS_MCP_DIRS = dir;
  return dir;
}

/** Extrai o JSON do primeiro bloco de texto de um CallToolResult. */
export function textoDe(resultado: unknown): string {
  const r = resultado as {
    content?: { type?: string; text?: string }[];
  };
  return r.content?.[0]?.text ?? "";
}

// O genérico existe para tipar a leitura nos testes; o uso único é
// intencional (a tipagem é o contrato da função).
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export function jsonDe<T>(resultado: unknown): T {
  return JSON.parse(textoDe(resultado)) as T;
}

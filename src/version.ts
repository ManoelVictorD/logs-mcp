/**
 * Versão do servidor. Mantida em sincronia manual com `package.json`
 * (o pacote é ESM puro e não lê o `package.json` em runtime).
 */
export const VERSION = "1.0.1";

/** Nome do servidor MCP, anunciado no handshake `initialize`. */
export const SERVER_NAME = "logs-mcp";

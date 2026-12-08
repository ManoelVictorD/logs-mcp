#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

/**
 * Transporte stdio (padrão, local): o cliente MCP inicia este processo
 * e fala JSON-RPC por stdin/stdout. Nada é escrito em stdout além do
 * protocolo — logs vão para stderr (ver `src/log.ts`).
 */
const server = createServer();
await server.connect(new StdioServerTransport());

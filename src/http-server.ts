#!/usr/bin/env node
import { createServer as createHttpServer } from "node:http";
import {
  StreamableHTTPServerTransport,
  type StreamableHTTPServerTransportOptions,
} from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { criarLimiteIp, hostPermitido, origemLocal, portaValida } from "./http-guard.js";
import { createServer } from "./server.js";
import { armarDrenagemHttp } from "./encerramento.js";
import { SERVER_NAME, VERSION } from "./version.js";

/**
 * Transporte Streamable HTTP (remoto, `/mcp`): o mesmo servidor MCP
 * servido por HTTP, sem estado (cada requisição cria um transporte
 * novo) e sem autenticação na v1.
 *
 * ATENÇÃO — uso local ou rede confiável apenas. Sem auth, qualquer um
 * que alcance a porta pode chamar as 6 tools (que são só leitura de
 * logs permitidos, mas o acesso irrestrito não deve ser exposto na
 * internet). Por isso o servidor escuta em 127.0.0.1 por padrão; para
 * ouvir em outra interface, defina HOST explicitamente. Auth (OAuth
 * 2.1, como manda a especificação MCP) é uma evolução documentada
 * (ver docs/architecture.md).
 *
 * Limites: corpo da requisição de no máximo 1 MB; timeout de 30 s.
 */

const PORT = portaValida(process.env.PORT);
if (PORT === null) {
  console.error("[logs-mcp] PORT inválida: informe um inteiro entre 1 e 65535.");
  process.exit(1);
}
const HOST = process.env.HOST ?? "127.0.0.1";
const MAX_CORPO_BYTES = 1024 * 1024;
// Flood de initialize (que não passa pelo limitador por tool):
// teto por IP numa janela de 60 s.
const MAX_REQUISICOES_MINUTO_IP = 240;
const dentroDoLimiteIp = criarLimiteIp(MAX_REQUISICOES_MINUTO_IP);

/**
 * Headers de segurança (A7) em TODA resposta, inclusive erros: sem
 * sniffing de tipo, sem embed em frame, sem referrer e sem cache.
 * Não há CORS de propósito (fail-closed): nenhum site pode ler as
 * respostas deste servidor — e a checagem de Origin abaixo impede
 * que um site malicioso use o navegador da vítima para chamar as
 * tools (proteção contra DNS rebinding, como manda a espec. MCP).
 */
const HEADERS_SEGURANCA: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "cache-control": "no-store",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
};

const server = createHttpServer((req, res) => {
  for (const [nome, valor] of Object.entries(HEADERS_SEGURANCA)) {
    res.setHeader(nome, valor);
  }
  if (!hostPermitido(req.headers.host, HOST)) {
    res.writeHead(403, { "content-type": "application/json" });
    res.end(JSON.stringify({ erro: "host_nao_permitido" }));
    return;
  }
  if (!origemLocal(req.headers.origin, PORT)) {
    res.writeHead(403, { "content-type": "application/json" });
    res.end(JSON.stringify({ erro: "origem_nao_permitida" }));
    return;
  }
  if (!dentroDoLimiteIp(req.socket.remoteAddress ?? "desconhecido")) {
    res.writeHead(429, { "content-type": "application/json" });
    res.end(JSON.stringify({ erro: "muitas_requisicoes" }));
    return;
  }
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);
  if (url.pathname === "/health" && req.method === "GET") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, name: SERVER_NAME, version: VERSION }));
    return;
  }
  if (url.pathname !== "/mcp") {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ erro: "rota_nao_encontrada" }));
    return;
  }
  if (req.method !== "POST") {
    // Servidor sem estado: não há sessão para GET (SSE) nem DELETE.
    res.writeHead(405, { "content-type": "application/json" });
    res.end(JSON.stringify({ erro: "metodo_nao_permitido" }));
    return;
  }

  // Timer cobre corpo E handler (14/12): só limpa no fim da resposta.
  const timer = setTimeout(() => {
    if (res.writableEnded) return;
    if (!res.headersSent) {
      res.writeHead(504, { "content-type": "application/json" });
      res.end(JSON.stringify({ erro: "tempo_esgotado" }));
    } else {
      res.destroy();
    }
  }, 30_000);
  res.on("finish", () => { clearTimeout(timer); });
  res.on("close", () => { clearTimeout(timer); });

  const partes: Buffer[] = [];
  let tamanho = 0;
  let grandeDemais = false;
  req.on("data", (chunk: Buffer) => {
    tamanho += chunk.length;
    if (tamanho > MAX_CORPO_BYTES) {
      grandeDemais = true;
      return;
    }
    partes.push(chunk);
  });
  req.on("end", () => {
    if (grandeDemais || res.writableEnded) {
      if (!res.writableEnded) {
        res.writeHead(413, { "content-type": "application/json" });
        res.end(JSON.stringify({ erro: "corpo_muito_grande" }));
      }
      return;
    }
    void (async () => {
      let corpo: unknown;
      try {
        corpo = JSON.parse(Buffer.concat(partes).toString("utf8")) as unknown;
      } catch {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ erro: "json_invalido" }));
        return;
      }
      try {
        // Sem gerador de session id: servidor sem estado (cada
        // requisição cria um transporte novo). O `as` é necessário
        // porque o `exactOptionalPropertyTypes` do projeto rejeita o
        // `undefined` explícito que o SDK aceita (ver o .d.ts do SDK).
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
        } as unknown as StreamableHTTPServerTransportOptions);
        const mcpServer = createServer(req.socket.remoteAddress ?? "desconhecido");
        await mcpServer.connect(transport);
        await transport.handleRequest(req, res, corpo);
        await mcpServer.close();
      } catch {
        // Erro genérico: nada de detalhe interno na resposta (A8).
        if (!res.writableEnded && !res.headersSent) {
          res.writeHead(500, { "content-type": "application/json" });
          res.end(JSON.stringify({ erro: "erro_interno" }));
        }
      }
    })();
  });
  req.on("error", () => {
    if (!res.writableEnded && !res.headersSent) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ erro: "requisicao_invalida" }));
    }
  });
});

// ESP-10 (2026-12-28): drenagem de conexões em SIGTERM e SIGINT.
armarDrenagemHttp({ servidor: server });

server.listen(PORT, HOST, () => {
  console.error(`[logs-mcp] HTTP na interface ${HOST}, porta ${String(PORT)}, rota /mcp`);
});

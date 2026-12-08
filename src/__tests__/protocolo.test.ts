import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { rmSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { criarDirLogs, jsonDe, textoDe } from "./helpers.js";

/**
 * Teste de protocolo: um cliente MCP real (SDK oficial) fala com o
 * servidor real por stdio — lista as tools, chama cada uma e verifica
 * as respostas. Exige `npm run build` antes (`dist/stdio.js`).
 */

let dir = "";
let client: Client;
let transport: StdioClientTransport;

beforeAll(async () => {
  dir = criarDirLogs();
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(raiz, "dist", "stdio.js")],
    env: { ...process.env, LOGS_MCP_DIRS: dir },
    stderr: "pipe",
  });
  client = new Client(
    { name: "logs-mcp-teste-protocolo", version: "1.0.0" },
    { capabilities: {} },
  );
  await client.connect(transport);
}, 30_000);

afterAll(async () => {
  await client.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("protocolo MCP (stdio)", () => {
  it("anuncia as 6 tools", async () => {
    const lista = await client.listTools();
    const nomes = lista.tools.map((t) => t.name).sort();
    expect(nomes).toEqual([
      "buscar_logs",
      "explicar_erro",
      "ler_trecho",
      "listar_logs",
      "rastrear_id",
      "resumir_logs",
    ]);
    for (const tool of lista.tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
    }
  });

  it("listar_logs responde por MCP", async () => {
    const resultado = await client.callTool({ name: "listar_logs", arguments: {} });
    expect(resultado.isError).toBeFalsy();
    const dados = jsonDe<{ total: number }>(resultado);
    expect(dados.total).toBe(3);
  });

  it("ler_trecho responde por MCP", async () => {
    const resultado = await client.callTool({
      name: "ler_trecho",
      arguments: { arquivo: "app.log", inicio: 1, limite: 1 },
    });
    const dados = jsonDe<{ linhas: { texto: string }[] }>(resultado);
    expect(dados.linhas[0]?.texto).toContain("servidor iniciado");
  });

  it("buscar_logs responde por MCP", async () => {
    const resultado = await client.callTool({
      name: "buscar_logs",
      arguments: { padrao: "ECONNREFUSED" },
    });
    expect(jsonDe<{ total_encontrado: number }>(resultado).total_encontrado).toBe(2);
  });

  it("resumir_logs responde por MCP", async () => {
    const resultado = await client.callTool({
      name: "resumir_logs",
      arguments: {},
    });
    expect(
      jsonDe<{ por_nivel: { ERROR: number } }>(resultado).por_nivel.ERROR,
    ).toBe(3);
  });

  it("explicar_erro responde por MCP", async () => {
    const resultado = await client.callTool({
      name: "explicar_erro",
      arguments: { texto: "Pix timeout: tempo esgotado no PSP" },
    });
    expect(jsonDe<{ padrao: { id: string } }>(resultado).padrao.id).toBe(
      "pix-timeout",
    );
  });

  it("rastrear_id responde por MCP", async () => {
    const resultado = await client.callTool({
      name: "rastrear_id",
      arguments: { id: "req-teste-123" },
    });
    expect(
      jsonDe<{ total_encontrado: number }>(resultado).total_encontrado,
    ).toBe(4);
  });

  it("argumento inválido é rejeitado pelo Zod com erro estruturado", async () => {
    const resultado = await client.callTool({
      name: "rastrear_id",
      arguments: { id: "a" },
    });
    expect(resultado.isError).toBe(true);
    expect(textoDe(resultado)).toContain("rastrear_id");
  });

  it("arquivo fora da allowlist vira erro genérico, sem caminho interno", async () => {
    const resultado = await client.callTool({
      name: "ler_trecho",
      arguments: { arquivo: "/etc/passwd" },
    });
    expect(resultado.isError).toBe(true);
    const texto = textoDe(resultado);
    expect(JSON.parse(texto).erro).toBe("arquivo_nao_permitido");
    expect(texto).not.toContain(dir);
    expect(texto).not.toContain("/etc/passwd");
  });
});

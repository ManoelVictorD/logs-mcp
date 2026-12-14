import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { criarLimiteIp, hostPermitido, origemLocal, portaValida } from "../http-guard.js";
import { abrirArquivoVerificado } from "../parser.js";
import {
  ArquivoNaoPermitidoError,
  criarLimitadorPorTool,
  lerConfig,
  resolverArquivo,
} from "../seguranca.js";

// Regressões da auditoria quíntupla 14/12/2026 (bloco C) — A69.
const dir = mkdtempSync(join(tmpdir(), "logs-mcp-1412-"));
process.env.LOGS_MCP_DIRS = dir;
afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

describe("auditoria 14/12 — FIFO não trava", () => {
  it("resolverArquivo recusa FIFO .log sem bloquear", async () => {
    if (process.platform === "win32") return;
    execFileSync("mkfifo", [join(dir, "preso.log")]);
    const resultado = await Promise.race([
      resolverArquivo("preso.log", lerConfig()).then(
        () => "resolveu",
        (e: unknown) => (e instanceof ArquivoNaoPermitidoError ? "negado" : "outro-erro"),
      ),
      new Promise<string>((r) => { setTimeout(() => { r("travou"); }, 3000); }),
    ]);
    expect(resultado).toBe("negado");
  }, 10_000);

  it("abrirArquivoVerificado recusa FIFO sem bloquear", async () => {
    if (process.platform === "win32") return;
    const resultado = await Promise.race([
      abrirArquivoVerificado(join(dir, "preso.log")).then(
        () => "abriu",
        (e: unknown) => (e instanceof ArquivoNaoPermitidoError ? "negado" : "outro-erro"),
      ),
      new Promise<string>((r) => { setTimeout(() => { r("travou"); }, 3000); }),
    ]);
    expect(resultado).toBe("negado");
  }, 10_000);
});

describe("auditoria 14/12 — Origin/Host/PORT", () => {
  it("Origin sem porta (80) não chama servidor na 3000", () => {
    expect(origemLocal("http://127.0.0.1", 3000)).toBe(false);
    expect(origemLocal("http://localhost", 3000)).toBe(false);
    expect(origemLocal("https://localhost", 3000)).toBe(false);
    expect(origemLocal("http://127.0.0.1:3000", 3000)).toBe(true);
    expect(origemLocal("http://127.0.0.1:80", 80)).toBe(true);
    expect(origemLocal("http://evil.example:3000", 3000)).toBe(false);
    expect(origemLocal(undefined, 3000)).toBe(true);
  });
  it("Host e PORT fail-closed", () => {
    expect(hostPermitido("127.0.0.1:3000", "127.0.0.1")).toBe(true);
    expect(hostPermitido("evil.example", "127.0.0.1")).toBe(false);
    expect(hostPermitido(undefined, "127.0.0.1")).toBe(false);
    expect(portaValida("abc")).toBeNull();
    expect(portaValida("70000")).toBeNull();
    expect(portaValida("3000")).toBe(3000);
    expect(portaValida(undefined)).toBe(3000);
  });
  it("limite por IP tem teto rígido de IPs", () => {
    const limite = criarLimiteIp(240, 3);
    for (let i = 0; i < 10; i++) expect(limite(`10.0.0.${String(i)}`)).toBe(true);
  });
  it("limitador por tool é por cliente", () => {
    const lim = criarLimitadorPorTool(1);
    expect(lim.permitir("ler_trecho", "cliente-a")).toBe(true);
    expect(lim.permitir("ler_trecho", "cliente-a")).toBe(false);
    expect(lim.permitir("ler_trecho", "cliente-b")).toBe(true);
  });
});

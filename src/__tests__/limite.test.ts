import { describe, it, expect } from "vitest";
import { criarLimitadorPorTool } from "../seguranca.js";

/**
 * Teste do limitador por tool (M2): 120 chamadas/minuto por tool.
 * O limitador é unitário (sem servidor) — a fiação no servidor
 * (server.ts, `comLimite`) é coberta pelo protocolo.test.ts.
 */
describe("limitador por tool", () => {
  it("permite até o limite e bloqueia a chamada seguinte", () => {
    const limitador = criarLimitadorPorTool(3);
    expect(limitador.permitir("buscar_logs")).toBe(true);
    expect(limitador.permitir("buscar_logs")).toBe(true);
    expect(limitador.permitir("buscar_logs")).toBe(true);
    expect(limitador.permitir("buscar_logs")).toBe(false);
  });

  it("o limite é por tool: estourar uma não bloqueia outra", () => {
    const limitador = criarLimitadorPorTool(1);
    expect(limitador.permitir("buscar_logs")).toBe(true);
    expect(limitador.permitir("buscar_logs")).toBe(false);
    expect(limitador.permitir("ler_trecho")).toBe(true);
  });

  it("limpar() zera os contadores", () => {
    const limitador = criarLimitadorPorTool(1);
    expect(limitador.permitir("buscar_logs")).toBe(true);
    expect(limitador.permitir("buscar_logs")).toBe(false);
    limitador.limpar();
    expect(limitador.permitir("buscar_logs")).toBe(true);
  });
});

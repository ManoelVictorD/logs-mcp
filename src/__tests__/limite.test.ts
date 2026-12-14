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

  it("teto de nomes distintos é por cliente e não bloqueia outro cliente", () => {
    const limitador = criarLimitadorPorTool(1000);
    let permitidas = 0;
    for (let i = 0; i < 10000; i += 1) {
      if (limitador.permitir(`tool${String(i)}`, "cliente-a")) permitidas += 1;
    }
    expect(permitidas).toBe(128);
    // Nome novo para outro cliente continua permitido (teto não é global
    // de nomes), e nome já conhecido do cliente-a segue a regra de taxa.
    expect(limitador.permitir("tool10000", "cliente-b")).toBe(true);
    expect(limitador.permitir("tool0", "cliente-a")).toBe(true);
  });

  it("teto global de chaves limita a memória mesmo variando o cliente", () => {
    const limitador = criarLimitadorPorTool(1000);
    let permitidas = 0;
    for (let cliente = 0; cliente < 20; cliente += 1) {
      for (let i = 0; i < 128; i += 1) {
        if (limitador.permitir(`tool${String(i)}`, `cliente-${String(cliente)}`)) {
          permitidas += 1;
        }
      }
    }
    expect(permitidas).toBe(1024);
  });

  it("limpar() zera os contadores", () => {
    const limitador = criarLimitadorPorTool(1);
    expect(limitador.permitir("buscar_logs")).toBe(true);
    expect(limitador.permitir("buscar_logs")).toBe(false);
    limitador.limpar();
    expect(limitador.permitir("buscar_logs")).toBe(true);
  });
});

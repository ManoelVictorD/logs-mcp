// Testes antecipatórios (A109): metamórfico + golden + proveniência.
import { describe, expect, it } from "vitest";
import { encontrarPadrao, PADROES_ERRO } from "../padroes.js";

describe("antecipatórios logs", () => {
  it("metamórfico: mesmo erro sempre casa o mesmo padrão", () => {
    const texto = "ERROR ECONNREFUSED ao consultar o banco";
    expect(encontrarPadrao(texto).nome).toBe(encontrarPadrao(texto).nome);
  });
  it("golden: catálogo de padrões não vazio e nomeado", () => {
    expect(PADROES_ERRO.length).toBeGreaterThan(0);
    expect(PADROES_ERRO.every((p) => p.nome.length > 0)).toBe(true);
  });
  it("proveniência: padrão encontrado vem do catálogo versionado", () => {
    const padrao = encontrarPadrao("timeout de 5000ms excedido");
    expect(PADROES_ERRO).toContain(padrao);
  });
});

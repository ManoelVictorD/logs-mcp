import { describe, it, expect } from "vitest";
import { encontrarPadrao } from "../padroes.js";

describe("padrões brasileiros", () => {
  it("reconhece timeout no Pix", () => {
    const padrao = encontrarPadrao(
      "Pix timeout: tempo esgotado aguardando confirmação do PSP",
    );
    expect(padrao.id).toBe("pix-timeout");
    expect(padrao.brasileiro).toBe(true);
    expect(padrao.oQueSignifica).toContain("Pix");
    expect(padrao.proximosPassos.length).toBeGreaterThan(0);
  });

  it("reconhece rejeição de NF-e na SEFAZ", () => {
    const padrao = encontrarPadrao(
      "NF-e rejeição SEFAZ: cStat 999, CST inválido na nota 123",
    );
    expect(padrao.id).toBe("nfe-sefaz");
    expect(padrao.brasileiro).toBe(true);
    expect(padrao.causasProvaveis.join(" ")).toContain("CST");
  });

  it("reconhece certificado digital vencido", () => {
    const padrao = encontrarPadrao("certificado digital vencido em 01/12/2026");
    expect(padrao.id).toBe("certificado-digital");
    expect(padrao.brasileiro).toBe(true);
  });

  it("reconhece falha em gateway de pagamento brasileiro", () => {
    const padrao = encontrarPadrao(
      "mercado pago recusou o pagamento: card declined",
    );
    expect(padrao.id).toBe("gateway-pagamento");
    expect(padrao.brasileiro).toBe(true);
  });
});

describe("padrões genéricos", () => {
  it("reconhece ECONNREFUSED", () => {
    expect(encontrarPadrao("connect ECONNREFUSED 127.0.0.1:5432").id).toBe(
      "econnrefused",
    );
  });

  it("reconhece memória esgotada", () => {
    expect(
      encontrarPadrao("JavaScript heap out of memory ao gerar relatório").id,
    ).toBe("oom");
  });

  it("reconhece disco cheio", () => {
    expect(encontrarPadrao("ENOSPC: no space left on device").id).toBe(
      "disco-cheio",
    );
  });

  it("reconhece erro HTTP 500", () => {
    expect(encontrarPadrao('GET /checkout " 500 812 "').id).toBe("http-5xx");
  });

  it("cai no genérico para erro desconhecido — nunca volta vazio", () => {
    const padrao = encontrarPadrao("frobnicate falhou no módulo zeta-9");
    expect(padrao.id).toBe("generico");
    expect(padrao.oQueSignifica.length).toBeGreaterThan(0);
    expect(padrao.proximosPassos.length).toBeGreaterThan(0);
  });
});

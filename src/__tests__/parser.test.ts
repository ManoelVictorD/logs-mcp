import { describe, it, expect } from "vitest";
import {
  agruparEventos,
  detectarNivelTexto,
  extrairInstante,
  normalizarTemplate,
  parseLinha,
} from "../parser.js";

describe("detecção de nível", () => {
  it("detecta ERROR, ERRO e FATAL como ERROR", () => {
    expect(detectarNivelTexto("2026-12-08 ERROR algo falhou")).toBe("ERROR");
    expect(detectarNivelTexto("ERRO ao salvar")).toBe("ERROR");
    expect(detectarNivelTexto("FATAL: sistema caiu")).toBe("ERROR");
  });

  it("detecta WARN e AVISO como WARN", () => {
    expect(detectarNivelTexto("WARN disco quase cheio")).toBe("WARN");
    expect(detectarNivelTexto("AVISO: certificado vence em 9 dias")).toBe("WARN");
  });

  it("classifica status HTTP 5xx como ERROR e 4xx como WARN", () => {
    expect(detectarNivelTexto('GET /x " 500 123 "')).toBe("ERROR");
    expect(detectarNivelTexto('GET /x " 404 123 "')).toBe("WARN");
    expect(detectarNivelTexto('GET /x " 200 123 "')).toBe("INFO");
  });

  it("devolve DESCONHECIDO quando não há nível", () => {
    expect(detectarNivelTexto("só um texto qualquer")).toBe("DESCONHECIDO");
  });
});

describe("timestamps", () => {
  it("lê ISO-8601", () => {
    const data = extrairInstante("2026-12-08T10:01:00.000Z ERROR x", 2026);
    expect(data?.toISOString()).toBe("2026-12-08T10:01:00.000Z");
  });

  it("lê formato brasileiro DD/MM/AAAA HH:MM:SS", () => {
    const data = extrairInstante("08/12/2026 10:01:00 INFO x", 2026);
    expect(data?.toISOString()).toBe("2026-12-08T10:01:00.000Z");
  });

  it("lê syslog com o ano informado", () => {
    const data = extrairInstante("Dec  8 10:01:00 host app: x", 2026);
    expect(data?.toISOString()).toBe("2026-12-08T10:01:00.000Z");
  });

  it("devolve null sem timestamp", () => {
    expect(extrairInstante("sem data nenhuma", 2026)).toBeNull();
  });
});

describe("parse de linha", () => {
  it("parseia JSONL com nível e mensagem", () => {
    const evento = parseLinha(
      '{"level":"ERROR","time":"2026-12-08T10:01:00.000Z","msg":"banco fora do ar"}',
      1,
      2026,
    );
    expect(evento.json).toBe(true);
    expect(evento.nivel).toBe("ERROR");
    expect(evento.texto).toBe("banco fora do ar");
    expect(evento.instante?.toISOString()).toBe("2026-12-08T10:01:00.000Z");
  });

  it("JSON inválido cai para o parser de texto sem quebrar", () => {
    const evento = parseLinha('{"level": ERROR quebrado', 1, 2026);
    expect(evento.json).toBe(false);
    expect(evento.nivel).toBe("ERROR");
  });

  it("agrupa stack trace no evento anterior", () => {
    const eventos = agruparEventos([
      parseLinha("2026-12-08T10:01:00.000Z ERROR falhou", 1, 2026),
      parseLinha("    at funcao (arquivo.js:10:5)", 2, 2026),
      parseLinha("    at outra (arquivo.js:20:3)", 3, 2026),
      parseLinha("2026-12-08T10:02:00.000Z INFO ok", 4, 2026),
    ]);
    expect(eventos).toHaveLength(2);
    expect(eventos[0]?.linhas).toBe(3);
    expect(eventos[0]?.nivel).toBe("ERROR");
    expect(eventos[1]?.nivel).toBe("INFO");
  });
});

describe("normalização de template", () => {
  it("agrupa erros iguais com valores diferentes", () => {
    const a = normalizarTemplate(
      "ECONNREFUSED 127.0.0.1:5432 req-1234 pedido 98765",
    );
    const b = normalizarTemplate(
      "ECONNREFUSED 10.0.0.9:5432 req-5678 pedido 12345",
    );
    expect(a).toBe(b);
    expect(a).toContain("ECONNREFUSED");
    expect(a).not.toContain("127.0.0.1");
  });

  it("normaliza UUID e caminho", () => {
    const t = normalizarTemplate(
      "falha no arquivo /var/log/app.log id 550e8400-e29b-41d4-a716-446655440000",
    );
    expect(t).toContain("{uuid}");
    expect(t).toContain("{caminho}");
  });
});

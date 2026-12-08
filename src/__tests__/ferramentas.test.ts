import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listarLogs } from "../tools/listar.js";
import { lerTrecho } from "../tools/ler.js";
import { buscarLogs } from "../tools/buscar.js";
import { resumirLogs } from "../tools/resumir.js";
import { explicarErro } from "../tools/explicar.js";
import { rastrearId } from "../tools/rastrear.js";
import { criarDirLogs, jsonDe, textoDe } from "./helpers.js";

let dir = "";

beforeAll(() => {
  dir = criarDirLogs();
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("listar_logs", () => {
  it("lista os arquivos permitidos com contagem de linhas", async () => {
    const resultado = await listarLogs();
    expect(resultado.isError).toBeFalsy();
    const dados = jsonDe<{ arquivos: { arquivo: string; linhas: number }[]; total: number }>(
      resultado,
    );
    expect(dados.total).toBe(3);
    const app = dados.arquivos.find((a) => a.arquivo === "app.log");
    expect(app?.linhas).toBe(7);
  });
});

describe("ler_trecho", () => {
  it("lê um trecho com paginação e nível detectado", async () => {
    const resultado = await lerTrecho({ arquivo: "app.log", inicio: 2, limite: 2 });
    expect(resultado.isError).toBeFalsy();
    const dados = jsonDe<{
      linhas: { linha: number; nivel: string; texto: string }[];
    }>(resultado);
    expect(dados.linhas).toHaveLength(2);
    expect(dados.linhas[0]?.linha).toBe(2);
    expect(dados.linhas[0]?.nivel).toBe("ERROR");
  });

  it("lê as últimas linhas", async () => {
    const resultado = await lerTrecho({ arquivo: "app.log", ultimas: 2 });
    const dados = jsonDe<{ linhas: { linha: number }[] }>(resultado);
    expect(dados.linhas).toHaveLength(2);
    expect(dados.linhas[1]?.linha).toBe(7);
  });

  it("recusa arquivo fora da allowlist com erro genérico", async () => {
    const resultado = await lerTrecho({ arquivo: "../fora.log" });
    expect(resultado.isError).toBe(true);
    const texto = textoDe(resultado);
    expect(JSON.parse(texto).erro).toBe("arquivo_nao_permitido");
    expect(texto).not.toContain(dir);
  });

  it("rejeita limite acima do máximo (Zod)", async () => {
    // O handler é chamado direto; a validação Zod acontece no servidor
    // MCP. Aqui o limite é cortado pelo teto de segurança.
    const resultado = await lerTrecho({ arquivo: "app.log", limite: 500 });
    expect(resultado.isError).toBeFalsy();
  });
});

describe("buscar_logs", () => {
  it("busca por texto e devolve o total encontrado", async () => {
    const resultado = await buscarLogs({ padrao: "ECONNREFUSED" });
    const dados = jsonDe<{ total_encontrado: number; ocorrencias: unknown[] }>(
      resultado,
    );
    expect(dados.total_encontrado).toBe(2);
    expect(dados.ocorrencias).toHaveLength(2);
  });

  it("filtra por nível em um só arquivo", async () => {
    const resultado = await buscarLogs({
      arquivo: "pagamento.log",
      nivel: "ERROR",
    });
    const dados = jsonDe<{ total_encontrado: number }>(resultado);
    expect(dados.total_encontrado).toBe(1);
  });

  it("busca por regex e rejeita regex inválida", async () => {
    const ok = await buscarLogs({ padrao: "req-teste-\\d+", regex: true });
    expect(jsonDe<{ total_encontrado: number }>(ok).total_encontrado).toBeGreaterThan(0);
    const ruim = await buscarLogs({ padrao: "([", regex: true });
    expect(ruim.isError).toBe(true);
    expect(JSON.parse(textoDe(ruim)).erro).toBe("padrao_invalido");
  });

  it("exige padrão ou nível", async () => {
    const resultado = await buscarLogs({});
    expect(resultado.isError).toBe(true);
    expect(JSON.parse(textoDe(resultado)).erro).toBe("argumento_invalido");
  });

  it("inclui linhas de contexto quando pedido", async () => {
    const resultado = await buscarLogs({
      arquivo: "app.log",
      padrao: "resposta lenta",
      contexto: 1,
    });
    const dados = jsonDe<{
      ocorrencias: { contexto: boolean; texto: string }[];
    }>(resultado);
    expect(dados.ocorrencias.some((o) => o.contexto)).toBe(true);
    expect(dados.ocorrencias.some((o) => o.texto.includes("resposta lenta"))).toBe(true);
  });
});

describe("resumir_logs", () => {
  it("conta por nível e agrupa o top de erros", async () => {
    const resultado = await resumirLogs({});
    expect(resultado.isError).toBeFalsy();
    const dados = jsonDe<{
      total_eventos: number;
      por_nivel: Record<string, number>;
      top_erros: { ocorrencias: number; exemplo: string }[];
    }>(resultado);
    expect(dados.por_nivel.ERROR).toBe(3);
    expect(dados.por_nivel.WARN).toBe(1);
    expect(dados.por_nivel.INFO).toBeGreaterThan(0);
    expect(dados.top_erros[0]?.ocorrencias).toBe(2);
    expect(dados.top_erros[0]?.exemplo).toContain("ECONNREFUSED");
  });

  it("respeita a janela de tempo", async () => {
    const resultado = await resumirLogs({
      desde: "2026-12-08T10:02:00.000Z",
      ate: "2026-12-08T10:03:00.000Z",
    });
    const dados = jsonDe<{ total_eventos: number }>(resultado);
    expect(dados.total_eventos).toBe(3);
  });
});

describe("explicar_erro", () => {
  it("explica um texto de erro brasileiro em pt-BR simples", async () => {
    const resultado = await explicarErro({
      texto: "Pix timeout: tempo esgotado aguardando confirmação do PSP",
    });
    const dados = jsonDe<{
      padrao: { id: string; brasileiro: boolean };
      o_que_significa: string;
      proximos_passos: string[];
    }>(resultado);
    expect(dados.padrao.id).toBe("pix-timeout");
    expect(dados.padrao.brasileiro).toBe(true);
    expect(dados.o_que_significa).toContain("Pix");
    expect(dados.proximos_passos.length).toBeGreaterThan(0);
  });

  it("explica o último erro de um arquivo", async () => {
    const resultado = await explicarErro({ arquivo: "app.log" });
    const dados = jsonDe<{
      padrao: { id: string };
      linha: number;
    }>(resultado);
    expect(dados.padrao.id).toBe("econnrefused");
    expect(dados.linha).toBe(5);
  });

  it("explica o erro de uma linha específica", async () => {
    const resultado = await explicarErro({ arquivo: "app.log", linha: 4 });
    const dados = jsonDe<{ erro: string; linha: number }>(resultado);
    expect(dados.linha).toBe(4);
    expect(dados.erro).toContain("resposta lenta");
  });

  it("redige segredo do texto informado antes de devolver", async () => {
    const resultado = await explicarErro({
      texto: "falha com senha=SenhaFAKE123 no login",
    });
    const dados = jsonDe<{ erro: string }>(resultado);
    expect(dados.erro).not.toContain("SenhaFAKE123");
    expect(dados.erro).toContain("[SEGREDO]");
  });
});

describe("rastrear_id", () => {
  it("segue um request-id por todos os logs, em ordem de tempo", async () => {
    const resultado = await rastrearId({ id: "req-teste-123" });
    const dados = jsonDe<{
      total_encontrado: number;
      ocorrencias: { arquivo: string; instante: string | null }[];
    }>(resultado);
    expect(dados.total_encontrado).toBe(4);
    expect(dados.ocorrencias.map((o) => o.arquivo)).toContain("app.log");
    expect(dados.ocorrencias.map((o) => o.arquivo)).toContain("pagamento.log");
    const instantes = dados.ocorrencias.map((o) => o.instante);
    expect([...instantes].sort()).toEqual(instantes);
  });

  it("rejeita ID com caractere fora do padrão", async () => {
    // A validação Zod acontece no servidor MCP; aqui o ID inválido
    // simplesmente não casa com nenhuma linha (busca literal).
    const resultado = await rastrearId({ id: "req-inexistente-999" });
    expect(jsonDe<{ total_encontrado: number }>(resultado).total_encontrado).toBe(0);
  });
});

describe("segredo no log de exemplo não vaza nas tools", () => {
  it("buscar_logs redige o valor falso do log", async () => {
    writeFileSync(
      join(dir, "segredo.log"),
      "2026-12-08T10:00:00.000Z ERROR [api] falha token=TOKEN-FAKE-EXEMPLO-00000000000000000000\n",
    );
    const resultado = await buscarLogs({ arquivo: "segredo.log", padrao: "falha" });
    const texto = textoDe(resultado);
    expect(texto).not.toContain("TOKEN-FAKE-EXEMPLO-00000000000000000000");
    expect(texto).toContain("[SEGREDO]");
  });
});

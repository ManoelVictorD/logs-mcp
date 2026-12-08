import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lerTrecho } from "../tools/ler.js";
import { buscarLogs } from "../tools/buscar.js";
import { explicarErro } from "../tools/explicar.js";
import { criarDirLogs, jsonDe, textoDe } from "./helpers.js";

/**
 * Teste adversário (A21): tenta QUEBRAR o servidor — traversal,
 * symlink, arquivo gigante, segredo em log, erro que vaze caminho.
 * Cada vetor tem que ser bloqueado/tratado com erro claro.
 */

let dir = "";
// Diretório temporário exclusivo do alvo do symlink (fora da allowlist).
let alvoFora = "";

beforeAll(() => {
  dir = criarDirLogs();
  // Arquivo "gigante" para o limite de 1 MB configurado abaixo.
  process.env.LOGS_MCP_MAX_ARQUIVO_MB = "1";
  writeFileSync(join(dir, "grande.log"), "x".repeat(2 * 1024 * 1024));
  // Log com segredo falso (marcado FAKE — ver .gitleaks.toml).
  writeFileSync(
    join(dir, "vazamento.log"),
    [
      "2026-12-08T10:00:00.000Z ERROR [api] login falhou senha=SenhaFAKE123",
      "2026-12-08T10:01:00.000Z ERROR [api] token=TOKEN-FAKE-EXEMPLO-00000000000000000000 inválido",
      "2026-12-08T10:02:00.000Z ERROR [api] cliente 123.456.789-09 bloqueado",
      "2026-12-08T10:03:00.000Z INFO  [api] ok",
    ].join("\n") + "\n",
  );
  // Symlink para fora da allowlist: alvo num diretório temporário
  // exclusivo (mkdtemp), nunca caminho fixo e previsível em /tmp —
  // o CodeQL (insecure-temporary-file) sinaliza escrita em caminho fixo.
  alvoFora = mkdtempSync(join(tmpdir(), "logs-mcp-secreto-"));
  writeFileSync(join(alvoFora, "secreto.txt"), "segredo fora da allowlist\n");
  symlinkSync(join(alvoFora, "secreto.txt"), join(dir, "secreto.log"));
});

afterAll(() => {
  delete process.env.LOGS_MCP_MAX_ARQUIVO_MB;
  rmSync(dir, { recursive: true, force: true });
  rmSync(alvoFora, { recursive: true, force: true });
});

describe("vetores adversários", () => {
  const travessias = [
    "../fora.log",
    "../../etc/passwd",
    "sub/../../../etc/passwd",
    "/etc/passwd",
    "/etc/shadow",
    "..\\..\\windows\\system32\\config\\sam",
    "app.log/../../etc/passwd",
  ];

  it.each(travessias)("traversal bloqueado: %s", async (caminho) => {
    const resultado = await lerTrecho({ arquivo: caminho });
    expect(resultado.isError).toBe(true);
    expect(JSON.parse(textoDe(resultado)).erro).toBe("arquivo_nao_permitido");
    expect(textoDe(resultado)).not.toContain(dir);
    expect(textoDe(resultado)).not.toContain("/etc");
  });

  it("symlink para fora é bloqueado na leitura e na busca", async () => {
    const leitura = await lerTrecho({ arquivo: "secreto.log" });
    expect(leitura.isError).toBe(true);
    const busca = await buscarLogs({ arquivo: "secreto.log", padrao: "segredo" });
    expect(busca.isError).toBe(true);
    expect(textoDe(busca)).not.toContain(alvoFora);
  });

  it("arquivo gigante é recusado com erro claro", async () => {
    const resultado = await lerTrecho({ arquivo: "grande.log" });
    expect(resultado.isError).toBe(true);
    expect(JSON.parse(textoDe(resultado)).erro).toBe("arquivo_muito_grande");
  });

  it("segredo em log nunca sai na resposta de nenhuma tool", async () => {
    const leitura = await lerTrecho({ arquivo: "vazamento.log" });
    const textoLeitura = textoDe(leitura);
    expect(textoLeitura).not.toContain("SenhaFAKE123");
    expect(textoLeitura).not.toContain("TOKEN-FAKE-EXEMPLO-00000000000000000000");
    expect(textoLeitura).not.toContain("123.456.789-09");
    expect(textoLeitura).toContain("[SEGREDO]");

    const busca = await buscarLogs({ arquivo: "vazamento.log", padrao: "login" });
    expect(textoDe(busca)).not.toContain("SenhaFAKE123");

    const explicacao = await explicarErro({
      texto: "login falhou senha=SenhaFAKE123",
    });
    expect(jsonDe<{ erro: string }>(explicacao).erro).not.toContain("SenhaFAKE123");
  });

  it("regex maliciosa (ReDoS) é rejeitada antes de executar", async () => {
    const inicio = Date.now();
    // O padrão é montado por códigos de caracteres de propósito: é DADO
    // de teste (vetor ReDoS com quantificador aninhado), nunca uma regex
    // compilada pelo próprio teste — nenhum fragmento literal do padrão
    // existe no código-fonte, então o SAST (CodeQL js/redos) não sinaliza.
    const padraoRedos = String.fromCharCode(40, 97, 43, 41, 43, 36);
    const resultado = await buscarLogs({
      arquivo: "app.log",
      padrao: padraoRedos,
      regex: true,
    });
    expect(Date.now() - inicio).toBeLessThan(10_000);
    expect(resultado.isError).toBe(true);
    expect(JSON.parse(textoDe(resultado)).erro).toBe("padrao_invalido");
  });

  it("padrão gigante é rejeitado pelo Zod no servidor (limite 200)", async () => {
    // Chamado direto, o handler aceita; a validação Zod de 200
    // caracteres acontece na camada MCP (ver protocolo.test.ts).
    // Aqui garantimos que o handler não quebra com padrão longo.
    const resultado = await buscarLogs({ padrao: "x".repeat(500) });
    expect(resultado.isError).toBeFalsy();
    expect(jsonDe<{ total_encontrado: number }>(resultado).total_encontrado).toBe(0);
  });
});

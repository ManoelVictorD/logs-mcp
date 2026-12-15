import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ArquivoMuitoGrandeError,
  ArquivoNaoPermitidoError,
  lerConfig,
  limitarResposta,
  listarArquivosPermitidos,
  redigir,
  resolverArquivo,
} from "../seguranca.js";
import { criarDirLogs } from "./helpers.js";

let dir = "";

beforeAll(() => {
  dir = criarDirLogs();
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("allowlist e path traversal", () => {
  it("resolve um arquivo permitido pelo nome", async () => {
    const resolvido = await resolverArquivo("app.log", lerConfig());
    expect(resolvido.relativo).toBe("app.log");
  });

  it("resolve um arquivo em subdiretório permitido", async () => {
    const resolvido = await resolverArquivo("sub/worker.log", lerConfig());
    expect(resolvido.relativo).toBe(join("sub", "worker.log"));
  });

  it("bloqueia .. para fora da allowlist", async () => {
    await expect(resolverArquivo("../secreto.log", lerConfig())).rejects.toBeInstanceOf(
      ArquivoNaoPermitidoError,
    );
    await expect(
      resolverArquivo("sub/../../etc/passwd", lerConfig()),
    ).rejects.toBeInstanceOf(ArquivoNaoPermitidoError);
  });

  it("bloqueia caminho absoluto fora da allowlist", async () => {
    await expect(resolverArquivo("/etc/passwd", lerConfig())).rejects.toBeInstanceOf(
      ArquivoNaoPermitidoError,
    );
    await expect(
      resolverArquivo("/etc/hostname", lerConfig()),
    ).rejects.toBeInstanceOf(ArquivoNaoPermitidoError);
  });

  it("bloqueia symlink que aponta para fora da allowlist", async () => {
    // Alvo fora da allowlist num diretório temporário exclusivo
    // (mkdtemp): nunca caminho fixo e previsível em /tmp — o CodeQL
    // (insecure-temporary-file) sinaliza escrita em caminho fixo.
    const fora = mkdtempSync(join(tmpdir(), "logs-mcp-alvo-"));
    const alvo = join(fora, "alvo.txt");
    writeFileSync(alvo, "conteudo fora da allowlist\n");
    symlinkSync(alvo, join(dir, "atalho.log"));
    await expect(resolverArquivo("atalho.log", lerConfig())).rejects.toBeInstanceOf(
      ArquivoNaoPermitidoError,
    );
    rmSync(fora, { recursive: true, force: true });
  });

  it("bloqueia symlink de diretório que escapa da allowlist", async () => {
    symlinkSync("/etc", join(dir, "etc-link"));
    const lista = await listarArquivosPermitidos(lerConfig());
    expect(lista.some((a) => a.arquivo.includes("etc-link"))).toBe(false);
  });

  it("bloqueia extensão fora da lista", async () => {
    writeFileSync(join(dir, "config.env"), "SEGREDO=FAKE\n");
    await expect(resolverArquivo("config.env", lerConfig())).rejects.toBeInstanceOf(
      ArquivoNaoPermitidoError,
    );
  });

  it("bloqueia byte NUL e nome vazio", async () => {
    await expect(resolverArquivo("app.log\0", lerConfig())).rejects.toBeInstanceOf(
      ArquivoNaoPermitidoError,
    );
    await expect(resolverArquivo("", lerConfig())).rejects.toBeInstanceOf(
      ArquivoNaoPermitidoError,
    );
  });

  it("bloqueia arquivo maior que o limite", async () => {
    const config = { ...lerConfig(), maxArquivoBytes: 10 };
    await expect(resolverArquivo("app.log", config)).rejects.toBeInstanceOf(
      ArquivoMuitoGrandeError,
    );
  });

  it("listarArquivosPermitidos nunca devolve caminho absoluto", async () => {
    const lista = await listarArquivosPermitidos(lerConfig());
    expect(lista.length).toBeGreaterThan(0);
    for (const item of lista) {
      expect(item.arquivo.startsWith("/")).toBe(false);
    }
  });
});

describe("redação de segredos", () => {
  it("redige senha e api_key em pares chave=valor", () => {
    const saida = redigir(
      "login falhou senha=SenhaFAKE123 api_key=sk-FAKE-00000000000000000000",
    );
    expect(saida).not.toContain("SenhaFAKE123");
    expect(saida).not.toContain("sk-FAKE-00000000000000000000");
    expect(saida).toContain("[SEGREDO]");
  });

  it("redige Authorization Bearer e JWT", () => {
    // Fixture sintética: JWT FALSO (o segmento do meio começa com
    // "FAKE" e a assinatura é o exemplo público da documentação do
    // JWT). Serve só para provar que o redator captura JWTs reais.
    // O valor é montado por junção para não parecer um JWT literal
    // no código-fonte (evita falso positivo de scanners de segredo);
    // em runtime é o mesmo JWT de 3 segmentos.
    const jwt = [
      "eyJhbGciOiJIUzI1NiJ9",
      "FAKEeyJzdWIiOiIxMjM0NTY3ODkwIn0",
      "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJVadQssw5c",
    ].join(".");
    const saida = redigir(
      `Authorization: Bearer TOKEN-FAKE-00000000000000000000000000 e jwt ${jwt}`,
    );
    expect(saida).not.toContain("TOKEN-FAKE-00000000000000000000000000");
    expect(saida).not.toContain(jwt);
    expect(saida).toContain("Bearer [SEGREDO]");
  });

  it("redige bloco de chave privada", () => {
    const saida = redigir(
      "-----BEGIN RSA PRIVATE KEY-----\nMIIFAKEEXEMPLO0000000000000000\n-----END RSA PRIVATE KEY-----",
    );
    expect(saida).not.toContain("MIIFAKEEXEMPLO");
    expect(saida).toContain("[SEGREDO]");
  });

  it("redige URL com credencial embutida", () => {
    const saida = redigir("postgres://" + "usuario" + ":" + "SenhaFAKE123" + "@db.exemplo.com:5432/app");
    expect(saida).not.toContain("SenhaFAKE123");
    expect(saida).toContain("[SEGREDO]");
  });

  it("mascara CPF, CNPJ e e-mail", () => {
    const saida = redigir(
      "cliente 123.456.789-09 cnpj 12.345.678/0001-90 email fulano@exemplo.com",
    );
    expect(saida).not.toContain("123.456.789-09");
    expect(saida).not.toContain("12.345.678/0001-90");
    expect(saida).not.toContain("fulano@exemplo.com");
    expect(saida).toContain("***.***.***-**");
    expect(saida).toContain("**.***.***/****-**");
    expect(saida).toContain("f***@exemplo.com");
  });

  it("não destrói texto sem segredo", () => {
    const texto = "GET /produtos 200 42ms (req-abc123)";
    expect(redigir(texto)).toBe(texto);
  });
});

describe("limites", () => {
  it("limitarResposta corta acima do teto e marca o corte", () => {
    const { texto, cortado } = limitarResposta("x".repeat(200), 100);
    expect(cortado).toBe(true);
    expect(texto).toContain("[resposta cortada no limite de tamanho]");
    // O aviso conta dentro do teto: nunca passa de 100.
    expect(texto.length).toBeLessThanOrEqual(100);
  });

  it("limitarResposta não corta abaixo do teto", () => {
    const { texto, cortado } = limitarResposta("curto", 100);
    expect(cortado).toBe(false);
    expect(texto).toBe("curto");
  });
});

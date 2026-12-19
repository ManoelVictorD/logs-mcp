// Regressao CodeQL js/file-system-race (CWE-367), alerta #18 de
// 2026-12-19: scripts/format-check.mjs fazia statSync(p) e depois
// readFileSync(p) pelo caminho (TOCTOU). A correcao abre uma vez e
// decide/le pelo descritor. Este teste executa os scripts de verdade
// numa arvore temporaria e trava o padrao antigo fora do codigo.
import { spawnSync } from "node:child_process";
import {
  mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const raiz = process.cwd();
const temporarios: string[] = [];

function arvore(arquivos: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "race-check-"));
  temporarios.push(dir);
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const destino = join(dir, nome);
    mkdirSync(join(destino, ".."), { recursive: true });
    writeFileSync(destino, conteudo);
  }
  return dir;
}

function rodar(script: string, cwd: string) {
  return spawnSync(process.execPath, [join(raiz, "scripts", script)], {
    cwd, encoding: "utf8",
  });
}

afterEach(() => {
  for (const dir of temporarios.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("format-check sem race de sistema de arquivos (alerta #18)", () => {
  it("aprova arvore limpa aninhada e seguindo link simbolico", () => {
    const dir = arvore({ "a/b/nota.md": "texto limpo\n", "codigo.mjs": "export const x = 1;\n" });
    symlinkSync(join(dir, "a/b/nota.md"), join(dir, "atalho.md"));
    const r = rodar("format-check.mjs", dir);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("format ok: 3 arquivos");
  });

  it("reprova espaco no fim de linha e arquivo sem quebra final", () => {
    const sujo = arvore({ "nota.md": "texto com espaco \n" });
    const r1 = rodar("format-check.mjs", sujo);
    expect(r1.status).toBe(1);
    expect(r1.stderr).toContain("espaco no fim");
    const semQuebra = arvore({ "nota.md": "sem quebra final" });
    const r2 = rodar("format-check.mjs", semQuebra);
    expect(r2.status).toBe(1);
    expect(r2.stderr).toContain("sem quebra final");
  });

  it("lint-real aprova codigo limpo e reprova padrao proibido", () => {
    const limpo = arvore({ "ok.mjs": "export const x = 1;\n" });
    expect(rodar("lint-real.mjs", limpo).status).toBe(0);
    const proibido = arvore({ "ruim.mjs": "export const y = " + "ev" + "al('1');\n" });
    const r = rodar("lint-real.mjs", proibido);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("padrao proibido");
  });

  it("scripts decidem e leem pelo descritor, sem checar pelo caminho", () => {
    for (const script of ["format-check.mjs", "lint-real.mjs"]) {
      const fonte = readFileSync(join(raiz, "scripts", script), "utf8");
      expect(fonte).toContain("openSync(p, 'r')");
      expect(fonte).toContain("fstatSync(fd)");
      expect(fonte).toContain("readFileSync(fd, 'utf8')");
      expect(fonte).toContain("finally { closeSync(fd); }");
      expect(fonte).not.toMatch(/\bstatSync\s*\(/);
      expect(fonte).not.toMatch(/\bexistsSync\s*\(/);
      expect(fonte).not.toMatch(/readFileSync\(p[,)]/);
    }
  });
});

// Regressão AUD-02/AUD-04 (auditoria especializada 17/12/2026):
// relatório de exemplo sem viewport (mobile ilegível, texto espremido)
// e contraste serious 3,91:1/3,55:1 (axe).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("auditoria especializada 17/12 — relatório de exemplo", () => {
  it.each(["src/demo.ts", "demo/relatorio-exemplo.html"])(
    "%s tem viewport e contraste AA",
    (arquivo) => {
      const conteudo = readFileSync(arquivo, "utf8");
      expect(conteudo).toContain('name="viewport"');
      expect(conteudo).not.toContain("color: #6b7280");
      expect(conteudo).not.toContain("background: #EA580C; color: #fff");
    },
  );
});

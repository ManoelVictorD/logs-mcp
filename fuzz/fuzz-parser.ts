// fuzz-parser.ts — fuzzing do parser de logs (A46, baseline v2.9).
//
// Entrada NÃO CONFIÁVEL: qualquer linha de log (texto bruto, JSONL
// malformado, timestamps estranhos). O parser é defensivo por documento
// (A10): linha malformada nunca quebra a varredura. A propriedade prova que
// as funções puras de `src/parser.ts` nunca lançam exceção, para QUALQUER
// string, e que os eventos devolvidos respeitam o contrato documentado
// (número da linha, nível no conjunto conhecido, instante nulo ou válido,
// agrupamento preservando o total de linhas físicas).
// Erros de validação documentados: linha sem nível vira DESCONHECIDO e
// linha sem timestamp vira instante nulo — nunca exceção.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  agruparEventos,
  detectarNivelTexto,
  ehContinuacao,
  extrairInstante,
  normalizarTemplate,
  parseLinha,
} from "../src/parser.js";
import type { EventoLog } from "../src/parser.js";

const RUNS = Number(
  (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env?.["FUZZ_RUNS"] ?? 1000,
);

const NIVEIS = ["ERROR", "WARN", "INFO", "DEBUG", "TRACE", "DESCONHECIDO"];

describe("fuzzing do parser de logs (A46)", () => {
  it("funções de linha nunca lançam e respeitam o contrato", () => {
    fc.assert(
      fc.property(fc.string(), (line) => {
        const evento = parseLinha(line, 7, 2026);
        expect(evento.linha).toBe(7);
        expect(evento.linhas).toBe(1);
        expect(NIVEIS).toContain(evento.nivel);
        expect(typeof evento.texto).toBe("string");
        expect(typeof evento.json).toBe("boolean");
        expect(evento.instante === null || !Number.isNaN(evento.instante.getTime())).toBe(true);
        const instante = extrairInstante(line, 2026);
        expect(instante === null || !Number.isNaN(instante.getTime())).toBe(true);
        expect(NIVEIS).toContain(detectarNivelTexto(line));
        expect(typeof ehContinuacao(line)).toBe("boolean");
        const template = normalizarTemplate(line);
        expect(typeof template).toBe("string");
        expect(template.length).toBeLessThanOrEqual(200);
      }),
      { numRuns: RUNS },
    );
  });

  it("agrupamento nunca lança e preserva o total de linhas físicas", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 50 }), (lines) => {
        const eventos: EventoLog[] = lines.map((line, i) => parseLinha(line, i + 1, 2026));
        const agrupados = agruparEventos(eventos);
        expect(agrupados.length).toBeLessThanOrEqual(eventos.length);
        const totalLinhas = agrupados.reduce((sum, e) => sum + e.linhas, 0);
        expect(totalLinhas).toBe(eventos.length);
        for (const evento of agrupados) {
          expect(NIVEIS).toContain(evento.nivel);
          expect(evento.linhas).toBeGreaterThanOrEqual(1);
        }
      }),
      { numRuns: RUNS },
    );
  });
});

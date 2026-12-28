import { describe, expect, it, vi } from "vitest";
import {
  armarDrenagemHttp,
  DRENAGEM_HTTP_MS,
  type ProcessoQueSinaliza,
  type ServidorQueDrena,
} from "../encerramento.js";

// ESP-10 (2026-12-28): parar de aceitar, fechar ociosa, esperar a
// leitura em andamento e forçar só depois do prazo declarado.
function montar(opcoes: { fechaSozinho: boolean; seletivo: boolean }) {
  const ouvintes = new Map<string, () => void>();
  const processo: ProcessoQueSinaliza = {
    once: (sinal, ouvinte) => {
      ouvintes.set(sinal, ouvinte);
    },
    exit: vi.fn(),
  };
  const servidor: ServidorQueDrena = {
    close: vi.fn((aoFechar: (erro?: Error) => void) => {
      if (opcoes.fechaSozinho) aoFechar();
    }),
    ...(opcoes.seletivo
      ? { closeIdleConnections: vi.fn(), closeAllConnections: vi.fn() }
      : {}),
  };
  const avisos: string[] = [];
  const drenar = armarDrenagemHttp({
    servidor,
    prazoMs: 40,
    processo,
    avisar: (m) => {
      avisos.push(m);
    },
  });
  return { ouvintes, processo, servidor, avisos, drenar };
}

describe("ESP-10 drenagem do HTTP de logs", () => {
  it("prazo declarado é de 8 segundos", () => {
    expect(DRENAGEM_HTTP_MS).toBe(8_000);
  });

  it("SIGINT drena e sai com código zero", () => {
    const c = montar({ fechaSozinho: true, seletivo: true });
    c.ouvintes.get("SIGINT")?.();
    expect(c.servidor.closeIdleConnections).toHaveBeenCalledTimes(1);
    expect(c.processo.exit).toHaveBeenCalledWith(0);
    expect(c.avisos.join(" ")).toContain("concluída");
  });

  it("sinal repetido não fecha o servidor duas vezes", () => {
    const c = montar({ fechaSozinho: false, seletivo: true });
    c.ouvintes.get("SIGTERM")?.();
    c.ouvintes.get("SIGTERM")?.();
    c.drenar();
    expect(c.servidor.close).toHaveBeenCalledTimes(1);
  });

  it("prazo estourado fecha à força com código um", () => {
    vi.useFakeTimers();
    try {
      const c = montar({ fechaSozinho: false, seletivo: true });
      c.ouvintes.get("SIGTERM")?.();
      vi.advanceTimersByTime(40);
      expect(c.servidor.closeAllConnections).toHaveBeenCalledTimes(1);
      expect(c.processo.exit).toHaveBeenCalledWith(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("sem fechamento seletivo o close sozinho ainda drena", () => {
    const c = montar({ fechaSozinho: true, seletivo: false });
    c.drenar();
    expect(c.processo.exit).toHaveBeenCalledWith(0);
  });

  it("prazo e registro padrão valem sem opção informada", () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const ouvintes = new Map<string, () => void>();
      const processo = {
        once: (s: string, f: () => void) => {
          ouvintes.set(s, f);
        },
        exit: vi.fn(),
      };
      armarDrenagemHttp({
        servidor: {
          close: (cb: (e?: Error) => void) => {
            cb();
          },
        },
        processo,
      });
      ouvintes.get("SIGTERM")?.();
      expect(processo.exit).toHaveBeenCalledWith(0);
      expect(erro).toHaveBeenCalled();
    } finally {
      erro.mockRestore();
    }
  });
});

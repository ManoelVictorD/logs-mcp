/**
 * Drenagem de conexões do transporte HTTP (ESP-10, 2026-12-28).
 *
 * Ao receber SIGTERM ou SIGINT, o servidor para de aceitar leitura
 * nova de log, fecha as conexões ociosas e deixa a resposta em
 * andamento terminar redigida. Passado o prazo, fecha à força e sai
 * com código um. Sinal repetido durante a drenagem não muda nada.
 */
export interface ServidorQueDrena {
  close: (aoFechar: (erro?: Error) => void) => void;
  closeIdleConnections?: () => void;
  closeAllConnections?: () => void;
}

export interface ProcessoQueSinaliza {
  once: (sinal: "SIGTERM" | "SIGINT", ouvinte: () => void) => void;
  exit: (codigo: number) => void;
}

export const DRENAGEM_HTTP_MS = 8_000;

export function armarDrenagemHttp(opcoes: {
  servidor: ServidorQueDrena;
  prazoMs?: number;
  processo?: ProcessoQueSinaliza;
  avisar?: (mensagem: string) => void;
}): () => void {
  const prazoMs = opcoes.prazoMs ?? DRENAGEM_HTTP_MS;
  const processo: ProcessoQueSinaliza = opcoes.processo ?? process;
  const avisar =
    opcoes.avisar ??
    ((mensagem: string) => {
      console.error(mensagem);
    });
  let drenando = false;
  const drenar = (origem: string): void => {
    if (drenando) return;
    drenando = true;
    avisar(
      `[logs-mcp] ${origem}: parando de aceitar e drenando por até ${String(prazoMs)} ms`,
    );
    opcoes.servidor.closeIdleConnections?.();
    const limite = setTimeout(() => {
      avisar("[logs-mcp] drenagem estourou o prazo, fechando à força");
      opcoes.servidor.closeAllConnections?.();
      processo.exit(1);
    }, prazoMs);
    limite.unref();
    opcoes.servidor.close(() => {
      clearTimeout(limite);
      avisar("[logs-mcp] drenagem concluída, processo encerrado");
      processo.exit(0);
    });
  };
  processo.once("SIGTERM", () => {
    drenar("SIGTERM");
  });
  processo.once("SIGINT", () => {
    drenar("SIGINT");
  });
  return () => {
    drenar("manual");
  };
}

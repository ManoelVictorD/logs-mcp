import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  abrirArquivoVerificado,
  agruparEventos,
  contarLinhas,
  parseLinha,
  varrerArquivo,
} from "../parser.js";
import {
  comTimeout,
  lerConfig,
  resolverArquivo,
  TimeoutError,
  type IdentidadeArquivo,
} from "../seguranca.js";
import { logTool } from "../log.js";
import { errorResult, okResult } from "../results.js";
import { anoPadrao, erroDeAcesso, formatarEvento } from "./comum.js";

/**
 * ler_trecho — lê um trecho de um arquivo de log permitido, com paginação.
 *
 * `inicio`/`limite` contam linhas físicas (1-based). `ultimas` lê as
 * N últimas linhas do arquivo (útil para "o que aconteceu agora?").
 * No máximo 500 linhas por chamada; o texto de cada linha é redigido.
 */

export const lerTrechoInputSchema = {
  arquivo: z.string().min(1).max(500),
  inicio: z.number().int().min(1).max(1_000_000).optional(),
  limite: z.number().int().min(1).max(500).optional(),
  ultimas: z.number().int().min(1).max(500).optional(),
};

export const lerTrechoOutputSchema = {
  arquivo: z.string(),
  inicio: z.number(),
  linhas: z.array(
    z.object({
      linha: z.number(),
      nivel: z.string(),
      instante: z.string().nullable(),
      texto: z.string(),
    }),
  ),
  total_linhas_lidas: z.number(),
  cortado: z.boolean(),
};

export async function lerTrecho(args: {
  arquivo: string;
  inicio?: number | undefined;
  limite?: number | undefined;
  ultimas?: number | undefined;
}): Promise<CallToolResult> {
  const config = lerConfig();
  const limite = Math.min(args.limite ?? 100, config.maxLinhasLeitura);
  try {
    const resolvido = await resolverArquivo(args.arquivo, config);
    const ano = anoPadrao();

    if (args.ultimas !== undefined) {
      const resultado = await comTimeout(
        lerUltimas(resolvido.real, args.ultimas, ano, resolvido.identidade),
        config.timeoutMs,
      );
      logTool("ler_trecho", "ok");
      return okResult({
        arquivo: resolvido.relativo,
        inicio: resultado.inicio,
        linhas: resultado.eventos.map(formatarEvento),
        total_linhas_lidas: resultado.linhasLidas,
        cortado: resultado.cortadoPorTeto,
      });
    }

    const inicio = args.inicio ?? 1;
    const resultado = await comTimeout(
      varrerArquivo(resolvido.real, {
        anoPadrao: ano,
        maxLinhas: config.maxLinhasVarredura,
        timeoutMs: config.timeoutMs,
        pular: inicio - 1,
        maxEventos: limite,
        identidade: resolvido.identidade,
      }),
      config.timeoutMs,
    );
    logTool("ler_trecho", "ok");
    return okResult({
      arquivo: resolvido.relativo,
      inicio,
      linhas: resultado.eventos.map(formatarEvento),
      total_linhas_lidas: resultado.linhasLidas,
      cortado: resultado.cortadoPorTeto || resultado.cortadoPorTempo,
    });
  } catch (error) {
    logTool("ler_trecho", "erro");
    if (error instanceof TimeoutError) {
      return errorResult(
        "tempo_esgotado",
        "A leitura demorou demais e foi interrompida. Tente um trecho menor.",
      );
    }
    return erroDeAcesso(error);
  }
}

/**
 * Lê as N últimas linhas físicas de um arquivo, lendo só o fim do
 * arquivo (o arquivo inteiro nunca vai para a memória). Os números de
 * linha são absolutos: a contagem total é feita por streaming.
 */
async function lerUltimas(
  caminhoReal: string,
  n: number,
  ano: number,
  identidade?: IdentidadeArquivo,
): Promise<{
  eventos: import("../parser.js").EventoLog[];
  inicio: number;
  linhasLidas: number;
  cortadoPorTeto: boolean;
}> {
  // Abre o arquivo PRIMEIRO e lê o tamanho do descritor já aberto
  // (fd.stat): um fs.stat antes do open é TOCTOU — o arquivo poderia
  // ser trocado entre a checagem e a leitura (CodeQL file-system-race).
  const fd = await abrirArquivoVerificado(caminhoReal, identidade);
  try {
    const tamanho = (await fd.stat()).size;
    // Último 1 MB basta para as N últimas linhas na imensa maioria dos
    // casos; se o arquivo for menor, lê tudo.
    const janela = Math.min(tamanho, 1024 * 1024);
    const inicioByte = tamanho - janela;
    const buffer = Buffer.alloc(janela);
    await fd.read(buffer, 0, janela, inicioByte);
    const texto = buffer.toString("utf8");
    const linhas = texto.split("\n");
    // A primeira linha do pedaço pode estar cortada no meio: descartar.
    if (inicioByte > 0) linhas.shift();
    // Remove a última entrada vazia quando o arquivo termina em \n.
    if (linhas.length > 0 && linhas[linhas.length - 1] === "") linhas.pop();
    const ultimas = linhas.slice(-n);
    const total = await contarLinhas(caminhoReal, identidade);
    const inicioLinha = total < 0 ? 1 : Math.max(1, total - ultimas.length + 1);
    const eventos = agruparEventos(
      ultimas.map((linha, i) => parseLinha(linha, inicioLinha + i, ano)),
    );
    return {
      eventos,
      inicio: inicioLinha,
      linhasLidas: total < 0 ? ultimas.length : total,
      cortadoPorTeto: false,
    };
  } finally {
    await fd.close();
  }
}

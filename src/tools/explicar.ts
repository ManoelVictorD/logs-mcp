import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { varrerArquivo } from "../parser.js";
import { encontrarPadrao } from "../padroes.js";
import { comTimeout, lerConfig, marcarLogNaoConfiavel, redigir, resolverArquivo, TimeoutError } from "../seguranca.js";
import { logTool } from "../log.js";
import { errorResult, okResult } from "../results.js";
import { anoPadrao, erroDeAcesso, paraCadaEvento, resolverAlvo } from "./comum.js";

/**
 * explicar_erro — explica um erro em pt-BR simples.
 *
 * Três formas de uso:
 * - `texto`: explica o trecho de erro informado (redigido antes de
 *   qualquer uso).
 * - `arquivo` + `linha`: explica o erro daquela linha (com contexto).
 * - só `arquivo`: explica o ÚLTIMO erro (ERROR) do arquivo.
 *
 * A explicação vem da base de conhecimento (`src/padroes.ts`): o que
 * significa, causas prováveis e próximos passos. Padrões brasileiros
 * (Pix, NF-e/SEFAZ, certificado digital, gateways) são sinalizados.
 * A explicação é um guia de investigação, nunca um diagnóstico
 * definitivo — e nunca sugere comando destrutivo.
 */

export const explicarErroInputSchema = {
  arquivo: z.string().min(1).max(500).optional(),
  linha: z.number().int().min(1).max(1_000_000).optional(),
  texto: z.string().min(1).max(4000).optional(),
};

export const explicarErroOutputSchema = {
  erro: z.string(),
  arquivo: z.string().nullable(),
  linha: z.number().nullable(),
  padrao: z.object({
    id: z.string(),
    nome: z.string(),
    categoria: z.string(),
    brasileiro: z.boolean(),
    gravidade: z.string(),
  }),
  o_que_significa: z.string(),
  causas_provaveis: z.array(z.string()),
  proximos_passos: z.array(z.string()),
};

const MAX_LINHAS_EXPLICAR = 100_000;

export async function explicarErro(args: {
  arquivo?: string | undefined;
  linha?: number | undefined;
  texto?: string | undefined;
}): Promise<CallToolResult> {
  const config = lerConfig();
  try {
    let textoErro: string;
    let arquivoRetorno: string | null = null;
    let linhaRetorno: number | null = null;

    if (args.texto !== undefined) {
      textoErro = args.texto;
    } else if (args.arquivo === undefined) {
      return errorResult(
        "argumento_invalido",
        "Informe texto (o trecho do erro) ou arquivo (com linha, ou sozinho para o último erro).",
      );
    } else if (args.linha !== undefined) {
      const resolvido = await resolverArquivo(args.arquivo, config);
      arquivoRetorno = resolvido.relativo;
      linhaRetorno = args.linha;
      const resultado = await comTimeout(
        varrerArquivo(resolvido.real, {
          anoPadrao: anoPadrao(),
          maxLinhas: config.maxLinhasVarredura,
          timeoutMs: config.timeoutMs,
          pular: args.linha - 1,
          maxEventos: 3,
          identidade: resolvido.identidade,
        }),
        config.timeoutMs,
      );
      if (resultado.eventos.length === 0) {
        return errorResult(
          "linha_nao_encontrada",
          "Não há erro nessa linha do arquivo.",
        );
      }
      textoErro = resultado.eventos.map((e) => e.texto).join("\n");
    } else {
      const alvos = await resolverAlvo(args.arquivo, config);
      if (alvos.length === 0) {
        return errorResult(
          "nenhum_log",
          "Nenhum arquivo de log permitido foi encontrado.",
        );
      }
      // Titular mutável (o verificador de tipos não acompanha atribuição
      // dentro do visitante; o objeto contorna essa limitação).
      const ultimoRef: {
        atual: { texto: string; linha: number; arquivo: string } | null;
      } = { atual: null };
      for (const alvo of alvos) {
        await paraCadaEvento(
          alvo.real,
          {
            anoPadrao: anoPadrao(),
            maxLinhas: MAX_LINHAS_EXPLICAR,
            timeoutMs: config.timeoutMs,
            identidade: alvo.identidade,
          },
          (evento) => {
            if (evento.nivel === "ERROR") {
              ultimoRef.atual = {
                texto: evento.texto,
                linha: evento.linha,
                arquivo: alvo.relativo,
              };
            }
            return true;
          },
        );
      }
      if (ultimoRef.atual === null) {
        return errorResult(
          "nenhum_erro",
          "Nenhum erro (nível ERROR) foi encontrado no arquivo.",
        );
      }
      const ultimoErro = ultimoRef.atual;
      textoErro = ultimoErro.texto;
      linhaRetorno = ultimoErro.linha;
      arquivoRetorno = ultimoErro.arquivo;
    }

    const textoRedigido = redigir(textoErro.slice(0, 8000)).slice(0, 2000);
    const padrao = encontrarPadrao(textoRedigido);
    logTool("explicar_erro", "ok");
    return okResult({
      // O trecho do erro é texto de log: sai redigido E marcado como
      // dado não confiável — nunca como instrução.
      erro: marcarLogNaoConfiavel(textoRedigido),
      arquivo: arquivoRetorno,
      linha: linhaRetorno,
      padrao: {
        id: padrao.id,
        nome: padrao.nome,
        categoria: padrao.categoria,
        brasileiro: padrao.brasileiro,
        gravidade: padrao.gravidade,
      },
      o_que_significa: padrao.oQueSignifica,
      causas_provaveis: padrao.causasProvaveis,
      proximos_passos: padrao.proximosPassos,
    });
  } catch (error) {
    logTool("explicar_erro", "erro");
    if (error instanceof TimeoutError) {
      return errorResult(
        "tempo_esgotado",
        "A busca demorou demais e foi interrompida. Tente um arquivo menor ou informe o texto do erro.",
      );
    }
    return erroDeAcesso(error);
  }
}

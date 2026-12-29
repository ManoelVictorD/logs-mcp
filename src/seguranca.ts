/**
 * Segurança do logs-mcp — o coração do projeto.
 *
 * Travas (definidas no THREAT-MODEL.md e documentadas no README):
 *
 * 1. SÓ LEITURA — nenhuma tool escreve, apaga ou trunca arquivo. O
 *    código não tem nenhuma chamada de escrita em disco fora da demo.
 * 2. ALLOWLIST de caminhos — só os diretórios de `LOGS_MCP_DIRS`
 *    (padrão: `./logs`) são legíveis. Qualquer caminho fora é recusado
 *    com erro genérico, sem revelar o caminho interno.
 * 3. Anti path traversal — `..`, caminho absoluto fora da allowlist e
 *    symlink que escape são bloqueados: o caminho é resolvido com
 *    `realpath` e comparado com o `realpath` de cada diretório
 *    permitido. A comparação usa o caminho real, não o textual.
 * 4. Redação de segredos — todo trecho de log devolvido passa por
 *    `redigir()`: tokens, senhas, chaves e dados pessoais (CPF, CNPJ,
 *    e-mail) são mascarados ANTES de sair do servidor.
 * 5. Limites — tamanho máximo de arquivo, de linhas por leitura, de
 *    caracteres por resposta e timeout por varredura. Arquivo gigante
 *    ou varredura lenta é cortado com erro claro, nunca trava o servidor.
 * 6. Logs são dados não confiáveis — o texto de um log nunca é
 *    executado, avaliado como código, nem usado para decidir o
 *    comportamento do servidor. Ele só é contado, classificado e exibido
 *    (redigido). E, desde a v1.1.0, todo texto de log devolvido sai
 *    cercado por marcadores explícitos de "dado não confiável"
 *    (`marcarLogNaoConfiavel()`): o agente que lê a saída vê, no
 *    próprio texto, que aquilo é dado — nunca instrução, ordem ou
 *    comando — e que nenhum pedido contido ali deve ser seguido.
 *    A marcação é aplicada em TODA saída que carrega texto de log
 *    (`formatarEvento`, `explicar_erro`, `top_erros` de `resumir_logs`).
 *
 * Fail-closed: qualquer falha de validação, de resolução de caminho ou
 * de leitura nega o acesso. Erro em check de autorização/validação
 * nunca libera nada (OWASP Top 10:2025 A10).
 */

import { MARCADOR_LOG_FIM, MARCADOR_LOG_INICIO, redigir } from "./redacao.js";
import { constants as fsConstants, promises as fs } from "node:fs";
import * as path from "node:path";

/** Extensões de arquivo de log aceitas. */
export const EXTENSOES_PERMITIDAS = new Set([
  ".log",
  ".txt",
  ".json",
  ".ndjson",
  ".out",
]);

/** Configuração de segurança, lida do ambiente (com padrões seguros). */
export interface ConfigSeguranca {
  /** Diretórios permitidos (caminhos absolutos, resolvidos). */
  diretorios: string[];
  /** Tamanho máximo de arquivo aceito, em bytes. */
  maxArquivoBytes: number;
  /** Máximo de linhas devolvidas por leitura. */
  maxLinhasLeitura: number;
  /** Máximo de caracteres por resposta de tool. */
  maxRespostaCaracteres: number;
  /** Tempo máximo de uma varredura, em milissegundos. */
  timeoutMs: number;
  /** Máximo de linhas varridas por operação de busca/resumo. */
  maxLinhasVarredura: number;
}

function lerNumero(
  env: NodeJS.ProcessEnv,
  nome: string,
  padrao: number,
  minimo: number,
  maximo: number,
): number {
  const bruto = env[nome];
  if (bruto === undefined || bruto.trim() === "") return padrao;
  const valor = Number(bruto);
  if (!Number.isFinite(valor)) return padrao;
  return Math.min(maximo, Math.max(minimo, Math.floor(valor)));
}

/** Lê a configuração do ambiente. Padrões seguros quando ausente. */
export function lerConfig(env: NodeJS.ProcessEnv = process.env): ConfigSeguranca {
  const bruto = env.LOGS_MCP_DIRS ?? "";
  const diretorios = bruto
    .split(",")
    .map((d) => d.trim())
    .filter((d) => d.length > 0)
    .map((d) => path.resolve(d));
  return {
    diretorios:
      diretorios.length > 0 ? diretorios : [path.resolve("logs")],
    maxArquivoBytes:
      lerNumero(env, "LOGS_MCP_MAX_ARQUIVO_MB", 50, 1, 500) * 1024 * 1024,
    maxLinhasLeitura: lerNumero(env, "LOGS_MCP_MAX_LINHAS_LEITURA", 500, 1, 5000),
    maxRespostaCaracteres: lerNumero(
      env,
      "LOGS_MCP_MAX_RESPOSTA_CARACTERES",
      100_000,
      1_000,
      1_000_000,
    ),
    timeoutMs: lerNumero(env, "LOGS_MCP_TIMEOUT_MS", 10_000, 1_000, 120_000),
    maxLinhasVarredura: 500_000,
  };
}

/** Erro genérico de acesso negado — nunca vaza o caminho interno. */
export class ArquivoNaoPermitidoError extends Error {
  constructor() {
    super("arquivo_nao_permitido");
    this.name = "ArquivoNaoPermitidoError";
  }
}

/** Erro de arquivo grande demais — sem revelar tamanho nem caminho. */
export class ArquivoMuitoGrandeError extends Error {
  constructor() {
    super("arquivo_muito_grande");
    this.name = "ArquivoMuitoGrandeError";
  }
}

/**
 * Resolve o caminho real de cada diretório permitido (uma vez por
 * chamada; diretórios inexistentes são ignorados em silêncio).
 */
async function diretoriosReais(
  config: ConfigSeguranca,
): Promise<string[]> {
  const reais: string[] = [];
  for (const dir of config.diretorios) {
    try {
      reais.push(await fs.realpath(dir));
    } catch {
      // Diretório permitido que não existe: ignorado (fail-closed para
      // aquele diretório; os demais continuam valendo).
    }
  }
  return reais;
}

function dentroDe(caminhoReal: string, diretorioReal: string): boolean {
  return (
    caminhoReal === diretorioReal ||
    caminhoReal.startsWith(diretorioReal + path.sep)
  );
}

/**
 * Resolve o argumento `arquivo` de uma tool para um caminho real de
 * arquivo, dentro da allowlist — ou lança `ArquivoNaoPermitidoError`.
 *
 * Aceita nome relativo (`app.log`, `sub/pagamento.log`) ou caminho
 * absoluto dentro de um diretório permitido. Rejeita: byte NUL,
 * caminho que não existe, diretório, extensão fora da lista, arquivo
 * maior que o limite, e qualquer caminho cujo `realpath` escape da
 * allowlist (é o que barra `..` e symlink para fora).
 */
/** Identidade (dev+ino) do arquivo resolvido, para conferir na abertura. */
export interface IdentidadeArquivo {
  dev: number;
  ino: number;
}

/**
 * Nome de arquivo seguro para sair na resposta: nome de log é dado não
 * confiável como o conteúdo — pode conter segredo (`senha=...log`),
 * quebra de linha e até o marcador de fim de conteúdo. Sai redigido,
 * sem controle e sem marcador (o caminho real interno não muda).
 */
export function nomeArquivoSeguro(nome: string): string {
  return redigir(nome)
    // eslint-disable-next-line no-control-regex -- remover controle é o objetivo
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .split(MARCADOR_LOG_INICIO).join("[marcador removido]")
    .split(MARCADOR_LOG_FIM).join("[marcador removido]");
}

export async function resolverArquivo(
  arquivo: string,
  config: ConfigSeguranca = lerConfig(),
): Promise<{
  real: string;
  relativo: string;
  diretorio: string;
  identidade: IdentidadeArquivo;
}> {
  if (
    typeof arquivo !== "string" ||
    arquivo.length === 0 ||
    arquivo.length > 500 ||
    arquivo.includes("\0")
  ) {
    throw new ArquivoNaoPermitidoError();
  }
  const permitidos = await diretoriosReais(config);
  if (permitidos.length === 0) throw new ArquivoNaoPermitidoError();

  const candidatos: string[] = path.isAbsolute(arquivo)
    ? [path.resolve(arquivo)]
    : permitidos.map((dir) => path.resolve(dir, arquivo));

  for (const candidato of candidatos) {
    let real: string;
    try {
      real = await fs.realpath(candidato);
    } catch {
      continue;
    }
    const dir = permitidos.find((d) => dentroDe(real, d));
    if (dir === undefined) continue;
    if (!EXTENSOES_PERMITIDAS.has(path.extname(real).toLowerCase())) {
      continue;
    }
    // Anti-TOCTOU (CWE-367): nada é conferido por nome antes de abrir.
    // Abre primeiro com O_NOFOLLOW (se o caminho virar symlink entre o
    // realpath e a abertura, o open falha em vez de seguir o link) e
    // todas as conferências (arquivo regular, tamanho, identidade
    // dev+ino) são feitas no descritor aberto, via fstat. Quem lê
    // depois reabre e reconfere a identidade.
    let handle;
    try {
      // O_NONBLOCK: FIFO/dispositivo .log não trava o open esperando
      // escritor (14/12); o fstat abaixo recusa não-regular.
      handle = await fs.open(
        real,
        fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK,
      );
      const aberto = await handle.stat();
      if (!aberto.isFile()) continue;
      if (aberto.size > config.maxArquivoBytes) {
        throw new ArquivoMuitoGrandeError();
      }
      return {
        real,
        relativo: nomeArquivoSeguro(path.relative(dir, real)),
        diretorio: dir,
        identidade: { dev: aberto.dev, ino: aberto.ino },
      };
    } catch (erro) {
      if (erro instanceof ArquivoMuitoGrandeError) throw erro;
      continue;
    } finally {
      await handle?.close().catch(() => undefined); // fechamento no finally: falha ao fechar não muda o veredito de acesso já tomado (ESP-17, 2026-12-29)
    }
  }
  throw new ArquivoNaoPermitidoError();
}

/**
 * Lista os arquivos de log permitidos (recursão até 3 níveis, no
 * máximo 1000 entradas). Symlinks de diretório que escapem da
 * allowlist são ignorados. Nunca devolve caminho absoluto.
 */
export async function listarArquivosPermitidos(
  config: ConfigSeguranca = lerConfig(),
): Promise<
  { arquivo: string; tamanhoBytes: number; modificadoEm: string }[]
> {
  const permitidos = await diretoriosReais(config);
  const saida: {
    arquivo: string;
    tamanhoBytes: number;
    modificadoEm: string;
  }[] = [];

  async function varrer(dirReal: string, base: string, profundidade: number): Promise<void> {
    if (saida.length >= 1000 || profundidade > 3) return;
    let entradas;
    try {
      entradas = await fs.readdir(dirReal, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entrada of entradas) {
      if (saida.length >= 1000) return;
      const caminho = path.join(dirReal, entrada.name);
      let real: string;
      try {
        real = await fs.realpath(caminho);
      } catch {
        continue;
      }
      if (!dentroDe(real, base)) continue;
      if (entrada.isDirectory()) {
        await varrer(real, base, profundidade + 1);
      } else if (entrada.isFile()) {
        if (!EXTENSOES_PERMITIDAS.has(path.extname(real).toLowerCase())) {
          continue;
        }
        let stat;
        try {
          stat = await fs.stat(real);
        } catch {
          continue;
        }
        if (stat.size > config.maxArquivoBytes) continue;
        saida.push({
          arquivo: nomeArquivoSeguro(path.relative(base, real)),
          tamanhoBytes: stat.size,
          modificadoEm: stat.mtime.toISOString(),
        });
      }
    }
  }

  for (const dir of permitidos) {
    await varrer(dir, dir, 1);
  }
  saida.sort((a, b) => a.arquivo.localeCompare(b.arquivo));
  return saida;
}

// ---------------------------------------------------------------------------
// Redação de segredos e dados pessoais
// ---------------------------------------------------------------------------

/**
 * Padrões de segredo redigidos ANTES de qualquer trecho de log sair do
 * servidor. A ordem importa: padrões específicos primeiro, genéricos
 * (`chave=valor`) por último. Valores falsos de exemplo/teste usam as
 * marcas FAKE/EXEMPLO e também são redigidos — a redação não depende
 * de o valor ser real.
 */
export { MARCADOR_LOG_FIM, MARCADOR_LOG_INICIO, AVISO_LOG_NAO_CONFIAVEL, marcarLogNaoConfiavel, redigir, limitarResposta, criarLimitadorPorTool, TimeoutError, comTimeout } from "./redacao.js";

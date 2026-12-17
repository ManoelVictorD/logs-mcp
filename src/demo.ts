#!/usr/bin/env node
/**
 * Demonstração do logs-mcp (`npm run demo`).
 *
 * Sobe o servidor MCP real (transporte stdio, processo filho) com os
 * logs de exemplo, chama as 6 ferramentas por um cliente MCP de
 * verdade e mostra as respostas no terminal. Ao final, gera um
 * relatório HTML de exemplo (`demo/relatorio-exemplo.html`) com a
 * identidade visual do projeto (papel-terminal #F4F1EA,
 * verde-terminal #047857, laranja #EA580C).
 *
 * Os logs de exemplo são sintéticos e claramente falsos (ver
 * examples/README.md) — nenhum dado real, nenhum segredo real.
 */
import { mkdtempSync, copyFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const VERDE = "\x1b[38;2;4;120;87m";
const LARANJA = "\x1b[38;2;234;88;12m";
const CINZA = "\x1b[90m";
const RESET = "\x1b[0m";
const NEGRITO = "\x1b[1m";

function titulo(texto: string): void {
  console.error(`\n${VERDE}${NEGRITO}══ ${texto} ${"═".repeat(Math.max(0, 60 - texto.length))}${RESET}`);
}

function jsonDe(resultado: unknown): Record<string, unknown> {
  const r = resultado as {
    content?: { type?: string; text?: string }[];
  };
  const texto = r.content?.[0]?.text ?? "{}";
  return JSON.parse(texto) as Record<string, unknown>;
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function main(): Promise<void> {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const dirExemplos = join(raiz, "examples");
  const dirDemo = join(raiz, "demo");
  const dirTemp = mkdtempSync(join(tmpdir(), "logs-mcp-demo-"));
  for (const arquivo of readdirSync(dirExemplos)) {
    if (arquivo.endsWith(".log")) {
      copyFileSync(join(dirExemplos, arquivo), join(dirTemp, arquivo));
    }
  }

  console.error(`${VERDE}${NEGRITO}logs-mcp — demonstração${RESET}`);
  console.error(`${CINZA}logs de exemplo (sintéticos) em: ${dirTemp}${RESET}`);

  const stdioPath = join(raiz, "dist", "stdio.js");
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [stdioPath],
    env: { ...process.env, LOGS_MCP_DIRS: dirTemp },
    stderr: "pipe",
  });
  const client = new Client(
    { name: "logs-mcp-demo", version: "1.0.0" },
    { capabilities: {} },
  );
  await client.connect(transport);

  const ferramentas = await client.listTools();
  titulo("Ferramentas anunciadas pelo servidor");
  for (const tool of ferramentas.tools) {
    console.error(`  ${VERDE}•${RESET} ${tool.name} — ${tool.description ?? ""}`);
  }

  titulo("1 · listar_logs — arquivos permitidos");
  const lista = jsonDe(await client.callTool({ name: "listar_logs", arguments: {} }));
  console.error(JSON.stringify(lista, null, 2));

  titulo("2 · ler_trecho — últimas linhas de app.log");
  const trecho = jsonDe(
    await client.callTool({
      name: "ler_trecho",
      arguments: { arquivo: "app.log", ultimas: 5 },
    }),
  );
  console.error(JSON.stringify(trecho, null, 2));

  titulo("3 · buscar_logs — todos os ERROR de pagamento.log");
  const busca = jsonDe(
    await client.callTool({
      name: "buscar_logs",
      arguments: { arquivo: "pagamento.log", nivel: "ERROR", limite: 5 },
    }),
  );
  console.error(JSON.stringify(busca, null, 2));

  titulo("4 · resumir_logs — resumo de todos os logs");
  const resumo = jsonDe(
    await client.callTool({ name: "resumir_logs", arguments: {} }),
  );
  console.error(JSON.stringify(resumo, null, 2));

  titulo("5 · explicar_erro — o último erro de pagamento.log, em pt-BR simples");
  const explicacao = jsonDe(
    await client.callTool({
      name: "explicar_erro",
      arguments: { arquivo: "pagamento.log" },
    }),
  );
  console.error(JSON.stringify(explicacao, null, 2));

  titulo("6 · rastrear_id — seguindo uma requisição (req-9f31c4)");
  const rastreio = jsonDe(
    await client.callTool({
      name: "rastrear_id",
      arguments: { id: "req-9f31c4" },
    }),
  );
  console.error(JSON.stringify(rastreio, null, 2));

  // Relatório HTML de exemplo com o resumo e a explicação.
  const porNivel = (resumo.por_nivel ?? {}) as Record<string, number>;
  const topErros = (resumo.top_erros ?? []) as { ocorrencias: number; exemplo: string }[];
  const padrao = (explicacao.padrao ?? {}) as { nome?: string; categoria?: string; brasileiro?: boolean };
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>logs-mcp — relatório de exemplo</title>
<style>
  body { background: #F4F1EA; color: #1f2937; font-family: system-ui, sans-serif; margin: 0; padding: 2rem; }
  .cartao { background: #fffdf8; border: 1px solid #d8d2c4; border-left: 6px solid #047857; border-radius: 10px; padding: 1.5rem; max-width: 860px; margin: 0 auto 1.5rem; }
  h1 { color: #047857; margin: 0 0 .25rem; }
  h2 { color: #047857; margin-top: 0; }
  .sub { color: #4b5563 /* AUD-04: #6b7280 era 3,91:1; #4b5563 = 6,12:1 */; }
  .etiqueta { display: inline-block; background: #C2410C; color: #fff /* AUD-04: branco sobre #EA580C = 3,55:1; sobre #C2410C = 5,18:1 */; border-radius: 999px; padding: .15rem .7rem; font-size: .8rem; font-weight: 700; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: .4rem .6rem; border-bottom: 1px solid #e5e0d3; }
  th { color: #047857; }
  code, pre { background: #ece7d9; border-radius: 6px; }
  pre { padding: 1rem; overflow-x: auto; white-space: pre-wrap; }
  td code { word-break: break-word; }
  @media (max-width: 640px) { body { padding: 1rem; } .cartao { padding: 1rem; } th, td { padding: .35rem .4rem; } }
  .rodape { text-align: center; color: #4b5563 /* AUD-04: #6b7280 era 3,91:1; #4b5563 = 6,12:1 */; font-size: .85rem; }
</style>
</head>
<body>
  <div class="cartao">
    <h1>logs-mcp — relatório de exemplo</h1>
    <p class="sub">Resumo gerado pela ferramenta <code>resumir_logs</code> sobre os logs sintéticos de <code>examples/</code>. Nenhum dado real.</p>
    <p><span class="etiqueta">${String(topErros.length)} ${topErros.length === 1 ? "tipo de erro" : "tipos de erro"}</span></p>
    <h2>Contagens por nível</h2>
    <table><tr><th>Nível</th><th>Eventos</th></tr>
    ${Object.entries(porNivel).map(([nivel, qtd]) => `<tr><td>${escaparHtml(nivel)}</td><td>${String(qtd)}</td></tr>`).join("\n    ")}
    </table>
    <h2>Erros mais frequentes</h2>
    <table><tr><th>Ocorrências</th><th>Erro (normalizado)</th></tr>
    ${topErros.map((e) => `<tr><td>${String(e.ocorrencias)}</td><td><code>${escaparHtml(e.exemplo)}</code></td></tr>`).join("\n    ")}
    </table>
  </div>
  <div class="cartao" style="border-left-color:#EA580C">
    <h2>Explicação em linguagem simples</h2>
    <p><strong>${escaparHtml(padrao.nome ?? "")}</strong> · ${escaparHtml(padrao.categoria ?? "")}${padrao.brasileiro === true ? " · 🇧🇷 padrão brasileiro" : ""}</p>
    <p>${escaparHtml(typeof explicacao.o_que_significa === "string" ? explicacao.o_que_significa : "")}</p>
    <h2>Próximos passos</h2>
    <ul>${((explicacao.proximos_passos ?? []) as string[]).map((p) => `<li>${escaparHtml(p)}</li>`).join("")}</ul>
  </div>
  <p class="rodape">logs-mcp 1.0.0 · gerado por <code>npm run demo</code> · logs sintéticos, sem dados reais</p>
</body>
</html>
`;
  const caminhoHtml = join(dirDemo, "relatorio-exemplo.html");
  writeFileSync(caminhoHtml, html);
  titulo("Relatório HTML gerado");
  console.error(`  ${caminhoHtml}`);

  await client.close();
  console.error(`\n${VERDE}${NEGRITO}Demonstração concluída — 6 ferramentas respondendo.${RESET}\n`);
}

main().catch((error: unknown) => {
  console.error(
    `${LARANJA}Demonstração falhou: ${error instanceof Error ? error.message : "erro desconhecido"}${RESET}`,
  );
  process.exit(1);
});

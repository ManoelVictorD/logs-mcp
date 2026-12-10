# Arquitetura — logs-mcp

> Decisões arquiteturais do logs-mcp 1.0.0 (2026-12-08). Método em 4
> passos (requisitos → escala → APIs/dados → componentes).

## 1. Requisitos e restrições

**O problema:** o agente de IA não consegue ler os logs da aplicação
para diagnosticar erro — o desenvolvedor/SRE faz grep manual e cada
minuto de diagnóstico manual é indisponibilidade.

**Requisitos funcionais:**

- Ler logs de aplicação (texto, JSON por linha, syslog) e devolver
  trechos, buscas, resumos e explicações — por ferramentas MCP.
- Explicar o erro em pt-BR simples, com padrões brasileiros (Pix,
  NF-e/SEFAZ, certificado digital, gateways).
- Seguir um ID de correlação por todos os logs (reconstruir uma
  requisição).

**Restrições (não negociáveis):**

- SÓ LEITURA: nenhuma tool escreve, apaga ou trunca arquivo.
- Allowlist de diretórios; fora dela, recusar (fail-closed).
- Nenhum segredo ou dado pessoal sai do servidor sem redação.
- Custo zero, local, sem conta, sem enviar dado para servidor externo.
- Node ≥ 24.24.0 (patch de segurança de 09/dez/2026 — baseline A32).

## 2. Escala e capacidade (números, não gosto)

- Arquivo de log aceito: até 50 MB por padrão (configurável, teto de
  500 MB). Acima disso, recusado com erro claro.
- Varredura: no máximo 200.000 linhas por arquivo no resumo e 100.000
  na busca/rastreio; timeout de 10 s por operação (configurável).
- Resposta de tool: no máximo 100.000 caracteres (configurável).
- Leitura: por streaming (`readline` sobre o arquivo) — um arquivo de
  50 MB nunca vai inteiro para a memória. O resumo agrega em memória
  constante (contadores + top 10 templates + linha do tempo por hora).

## 3. APIs e modelo de dados

**Protocolo:** MCP (JSON-RPC) sobre stdio (padrão) e Streamable HTTP
(`/mcp`, sem estado — cada requisição cria um transporte novo).
SDK oficial `@modelcontextprotocol/sdk` 1.32.2; validação Zod 4.6.7 em
todos os argumentos; `structuredContent` tipado por tool.

**Ferramentas (6, todas `readOnlyHint: true`):**

| Tool | Entrada | Saída |
| ---- | ------- | ----- |
| `listar_logs` | — | arquivos permitidos (nome relativo, tamanho, linhas, modificação) |
| `ler_trecho` | arquivo, inicio/limite ou ultimas | eventos com linha, nível, instante e texto redigido |
| `buscar_logs` | arquivo?, padrão/regex?, nível?, janela?, contexto?, limite? | ocorrências + total + linhas varridas + cortado? |
| `resumir_logs` | arquivo?, janela? | contagens por nível, top erros, linha do tempo por hora |
| `explicar_erro` | texto, ou arquivo (+linha, ou só para o último erro) | padrão, o que significa, causas, próximos passos |
| `rastrear_id` | id, arquivo?, limite? | ocorrências do ID em ordem de tempo |

**Modelo interno:** `EventoLog` (linha inicial, nº de linhas, nível,
instante, texto, json?) — eventos multi-linha (stack traces) são um
evento só. `normalizarTemplate()` transforma o erro num template
(números, UUIDs, IPs, caminhos, hex e trechos entre aspas viram
marcadores) para o top erros.

**Configuração (ambiente, com padrões seguros):** `LOGS_MCP_DIRS`
(padrão `./logs`), `LOGS_MCP_MAX_ARQUIVO_MB` (50),
`LOGS_MCP_MAX_LINHAS_LEITURA` (500), `LOGS_MCP_MAX_RESPOSTA_CARACTERES`
(100.000), `LOGS_MCP_TIMEOUT_MS` (10.000), `PORT`/`HOST` (HTTP).

## 4. Componentes

```
src/
  server.ts        factory MCP: registra as 6 tools (stdio + HTTP)
  stdio.ts         transporte stdio
  http-server.ts   transporte Streamable HTTP (loopback, corpo ≤ 1 MB, 30 s)
  seguranca.ts     allowlist + realpath + redação + limites + timeout
  parser.ts        níveis, timestamps, JSONL, multi-linha, streaming, templates
  padroes.ts       base de conhecimento de erros (inclui padrões brasileiros)
  tools/           uma tool por arquivo (listar, ler, buscar, resumir, explicar, rastrear)
  tools/comum.ts   varredura por streaming + erros genéricos + formatação
  demo.ts          demonstração real (cliente MCP de verdade + relatório HTML)
  log.ts / results.ts / version.ts   log mínimo, resultados MCP, versão
```

**Decisões registradas (ADRs):**

- **Monólito modular, sem framework HTTP:** o servidor HTTP é
  `node:http` puro — sem Express/Fastify — porque a superfície é
  mínima (uma rota + health) e cada dependência é superfície de ataque.
- **SDK oficial v1 (`@modelcontextprotocol/sdk` 1.32.2), não a v2
  partida:** a v1 é a usada pelo mcp-guard (mesma versão, auditada);
  a factory `createServer()` isola a versão do SDK num só arquivo.
- **Sem autenticação no HTTP na v1:** documentado como limitação —
  o servidor escuta só em loopback por padrão. OAuth 2.1 (como manda
  a especificação MCP) é a evolução documentada; expor na internet sem
  ela é proibido no README e no THREAT-MODEL.
- **Redação antes de devolver, nunca depois:** `redigir()` é chamado
  em `formatarEvento()` e em `explicar_erro` — não há caminho de saída
  de texto de log que não passe por ela. Testes adversários provam
  isso (ver `docs/TESTE-ADVERSARIO.md`).
- **Logs são dados não confiáveis:** o texto de log nunca é executado,
  avaliado como código, nem usado para decidir comportamento. Ele só é
  contado, classificado e exibido (redigido).
- **Erros genéricos (A8):** nenhuma resposta de erro contém caminho
  interno, stack trace ou trecho de log. O detalhe vai só para o log
  interno (que registra só tool + status).
- **Sem dependência de rede em runtime:** nenhuma chamada externa —
  o servidor funciona offline. A única rede é a do transporte HTTP
  local (quando ligado).

## 5. O que fica fora da v1 (roadmap)

- Autenticação OAuth 2.1 no transporte HTTP (para exposição segura).
- Suporte a `.gz` e a arquivos rotacionados (`app.log.1`,
  `app.log.2.gz`) sem descompactar para disco.
- Detecção de anomalia (pico de erros por z-score) e comparação de
  janelas (erros novos/desaparecidos entre dois períodos).
- Mais padrões brasileiros (erros de bancos, de operadoras, de
  marketplaces) alimentados por casos reais.
- Prompt MCP de "diagnóstico guiado" (perguntas ao agente antes de
  chamar as tools) — hoje a explicação já vem nas tools.

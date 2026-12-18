# logs-mcp

**Servidor MCP que lê, resume e explica logs — diagnóstico de erro para agentes de IA, em pt-BR.**

[![CI](https://github.com/ManoelVictorD/logs-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/ManoelVictorD/logs-mcp/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/ManoelVictorD/logs-mcp/badge)](https://scorecard.dev/viewer/?uri=github.com/ManoelVictorD/logs-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

O agente de IA não consegue ler os logs da aplicação para diagnosticar
erro — o desenvolvedor/SRE faz grep manual e cada minuto de
diagnóstico manual é indisponibilidade. O logs-mcp dá ao agente 6
ferramentas para ler, resumir e explicar os logs, em pt-BR simples,
com os erros brasileiros explicados (Pix, NF-e/SEFAZ, certificado
digital, gateways) — e com a segurança como centro: só leitura,
allowlist de caminhos, anti path traversal e redação de segredos em
toda saída.

```bash
npm run demo   # sobe o servidor MCP de verdade e mostra as 6 ferramentas respondendo
```

## A dor (validada)

| Pergunta | Resposta |
| -------- | -------- |
| **Quem paga?** | Desenvolvedor e SRE que diagnosticam erro em produção. |
| **Qual é a dor, em uma frase?** | O agente de IA não consegue ler os logs da aplicação para diagnosticar erro. |
| **O que ele usa hoje no lugar?** | Grep manual no terminal, ou o agente não alcança os logs. |
| **Quanto vale resolver?** | Cada minuto de diagnóstico manual é indisponibilidade — o diagnóstico passa de minutos para segundos. |
| **Como ele descobre o produto?** | Busca no GitHub por "MCP logs server"; comunidade MCP; publicações do autor sobre IA Aplicada e Cybersecurity. |
| **Qual é o menor entregável que prova o valor?** | Um comando que explica o último erro do log em linguagem simples. |

## O que existe hoje (verificação prévia — 2026-12-08)

Pesquisa feita antes de construir, no GitHub e nos diretórios de
servidores MCP. **Não existe nenhum servidor de logs em pt-BR, com
explicação em linguagem simples, padrões de erro brasileiros e
segurança por allowlist + redação de segredos como núcleo.** Os
existentes fazem leitura/busca/resumo em inglês — nenhum explica o
erro para quem não é especialista e nenhum trata o log como dado
sensível.

| Servidor | O que faz | O que NÃO faz (nosso diferencial) |
| -------- | --------- | ---------------------------------- |
| **logs-mcp** (0xmortuex) — [glama.ai/mcp/servers/0xmortuex/logs-mcp](https://glama.ai/mcp/servers/0xmortuex/logs-mcp) | Servidor MCP em Python que varre gigabytes de logs: `error_clusters`, `timeline`, `trace_request`, `compare_windows`, `.gz` e rotacionados, memória constante | Em inglês, sem explicação em linguagem simples, sem padrões brasileiros, sem redação de segredos documentada; é Python, não TypeScript/SDK oficial |
| **log-intelligence-mcp** (eamonboyle) — [glama.ai/mcp/servers/eamonboyle/log-intelligence-mcp](https://glama.ai/mcp/servers/eamonboyle/log-intelligence-mcp) | Servidor MCP em Node: ingestão de Serilog/Elasticsearch/SQLite, fingerprint de erro, detecção de anomalia (z-score), regressão pós-deploy | Em inglês, exige ingestão/configuração, sem explicação simples, sem padrões brasileiros, sem allowlist/redação como núcleo |
| **local-logs-mcp-server** (mariosss) — [mcpservers.org/servers/github-com-mariosss-local-logs-mcp-server](https://mcpservers.org/servers/github-com-mariosss-local-logs-mcp-server) | Tail, busca e erros recentes; autodetecta diretórios de log; só leitura | Em inglês, sem resumo, sem explicação, sem padrões brasileiros; a autodetectação de diretórios é acesso mais amplo que a nossa allowlist explícita |
| **MCP-Analyzer / MCP Log Reader** (klara-research) — [glama.ai/mcp/servers/klara-research/MCP-Analyzer](https://glama.ai/mcp/servers/klara-research/MCP-Analyzer) | Lê logs **do próprio protocolo MCP** para depurar integrações (1 tool) | Outro escopo: não lê logs de aplicação |
| **log-reader-mcp** (hassansaadfr) — [glama.ai/mcp/servers/hassansaadfr/log-reader-mcp](https://glama.ai/mcp/servers/hassansaadfr/log-reader-mcp) | Lê `logs/logs.log` com filtro de tempo e nível, resumo | Em inglês, caminho fixo, sem explicação, sem padrões brasileiros, sem redação |

**Decisão de escopo (registrada):** não há sobreposição total com
nenhum concorrente. O escopo foi mantido, com os diferenciais como
núcleo do projeto: **pt-BR nativo, explicação em linguagem simples,
padrões de erro brasileiros, e segurança por allowlist + redação de
segredos**. O que os concorrentes fazem melhor (varredura de gigabytes
com `.gz`/rotacionados, detecção de anomalia, comparação de janelas)
entrou no roadmap (`docs/architecture.md` §5) — não foi copiado na v1.

## Ferramentas (6 — todas só leitura)

| Tool | O que faz |
| ---- | --------- |
| `listar_logs` | Lista os arquivos de log permitidos (nome, tamanho, linhas, última modificação) |
| `ler_trecho` | Lê um trecho com paginação (`inicio`/`limite`) ou as últimas N linhas (`ultimas`) |
| `buscar_logs` | Busca por texto ou regex e/ou nível (ERROR/WARN/INFO/DEBUG/TRACE), com janela de tempo e contexto |
| `resumir_logs` | Resumo do período: contagens por nível, top erros (agrupados por template) e linha do tempo por hora |
| `explicar_erro` | Explica um erro em pt-BR simples: o que significa, causas prováveis, próximos passos |
| `rastrear_id` | Segue um request-id/trace-id por todos os logs, em ordem de tempo |

Exemplo de chamada (via cliente MCP):

```json
{ "name": "resumir_logs", "arguments": {} }
```

```json
{
  "periodo": { "desde": null, "ate": null },
  "arquivos": ["app.log", "pagamento.log"],
  "total_eventos": 42,
  "por_nivel": { "ERROR": 13, "WARN": 8, "INFO": 21, "DEBUG": 0, "TRACE": 0, "DESCONHECIDO": 0 },
  "top_erros": [
    { "ocorrencias": 4, "primeira_vez": "2026-12-08T02:00:05.900Z", "ultima_vez": "2026-12-08T02:00:17.400Z", "exemplo": "ECONNREFUSED {ip} ao consultar o banco (req-{n})" }
  ],
  "linha_do_tempo": [ { "hora": "2026-12-08T02:00:00Z", "erros": 13, "avisos": 8 } ],
  "cortado": false
}
```

```json
{ "name": "explicar_erro", "arguments": { "arquivo": "pagamento.log" } }
```

```json
{
  "erro": "Pix timeout: tempo esgotado aguardando confirmação do PSP...",
  "padrao": { "id": "pix-timeout", "nome": "Timeout no Pix (PSP)", "categoria": "Pagamento / Pix", "brasileiro": true, "gravidade": "alta" },
  "o_que_significa": "A cobrança Pix não foi concluída a tempo: ou o QR Code expirou antes do pagamento, ou o provedor de pagamento (PSP) não respondeu dentro do prazo...",
  "causas_provaveis": [ "QR Code com prazo de expiração curto demais...", "..." ],
  "proximos_passos": [ "Confira no painel do PSP se a cobrança existe e qual o status dela...", "..." ]
}
```

## Instalação

Requisitos: **Node ≥ 24.24.0** (patch de segurança de 09/dez/2026).

```bash
git clone https://github.com/ManoelVictorD/logs-mcp.git
cd logs-mcp
npm ci
npm run build
```

## Configuração

O servidor lê **só** os diretórios de `LOGS_MCP_DIRS` (padrão: `./logs`
no diretório de trabalho). Aponte para a pasta de logs da sua
aplicação — nunca para `/` ou para a pasta pessoal inteira.

| Variável | Padrão | O que faz |
| -------- | ------ | --------- |
| `LOGS_MCP_DIRS` | `./logs` | Diretórios permitidos, separados por vírgula |
| `LOGS_MCP_MAX_ARQUIVO_MB` | `50` | Tamanho máximo de arquivo aceito (teto: 500) |
| `LOGS_MCP_MAX_LINHAS_LEITURA` | `500` | Máximo de linhas por leitura |
| `LOGS_MCP_MAX_RESPOSTA_CARACTERES` | `100000` | Máximo de caracteres por resposta |
| `LOGS_MCP_TIMEOUT_MS` | `10000` | Tempo máximo de uma varredura |
| `PORT` / `HOST` (HTTP) | `3000` / `127.0.0.1` | Porta e interface do transporte HTTP |

Exemplo (`.env` — copie `.env.example`):

```bash
LOGS_MCP_DIRS=/var/log/minha-aplicacao
```

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "logs-mcp": {
      "command": "node",
      "args": ["/caminho/para/logs-mcp/dist/stdio.js"],
      "env": { "LOGS_MCP_DIRS": "/var/log/minha-aplicacao" }
    }
  }
}
```

### Claude Code

```bash
claude mcp add logs-mcp \
  -e LOGS_MCP_DIRS=/var/log/minha-aplicacao \
  -- node /caminho/para/logs-mcp/dist/stdio.js
```

### Cursor (`.cursor/mcp.json`) e VS Code (`.vscode/mcp.json`)

Ver `examples/README.md` (com os trechos prontos).

### Transporte HTTP (rede local/confiável)

```bash
npm run start:http   # escuta em 127.0.0.1:3000/mcp
```

Configure o cliente para o endpoint `http://127.0.0.1:3000/mcp`
(Streamable HTTP, sem estado). **Não exponha essa porta na
internet:** a v1 não tem autenticação — ver `THREAT-MODEL.md`.

## Demonstração

```bash
npm run demo
```

Sobe o servidor MCP real (stdio, processo filho), chama as 6
ferramentas por um cliente MCP de verdade contra logs de exemplo
sintéticos e gera `demo/relatorio-exemplo.html` com a identidade
visual do projeto (papel-terminal `#F4F1EA`, verde-terminal
`#047857`, laranja `#EA580C`).

Os logs de exemplo (`examples/*.log`) são **sintéticos e claramente
falsos** — nenhum dado real, nenhum segredo real. Eles incluem
segredos falsos (marcados `FAKE`/`EXEMPLO`) para demonstrar a redação:
a saída das tools nunca contém esses valores (a demo tem 0
ocorrências de `FAKE` na saída).

## Travas de segurança

Definidas e detalhadas em `THREAT-MODEL.md`. Resumo:

- **Só leitura** — nenhuma tool escreve, apaga ou trunca arquivo.
- **Allowlist de caminhos** — só `LOGS_MCP_DIRS` é legível; fora
  dela, recusar com erro genérico.
- **Anti path traversal** — `..`, caminho absoluto fora da allowlist
  e symlink que escape são bloqueados com `realpath` (o caminho real,
  não o textual, é comparado com a allowlist).
- **Redação de segredos** — todo trecho devolvido passa por redação
  (tokens, senhas, chaves, JWT, chaves de API, chave privada, URL com
  credencial) e mascaramento de dados pessoais (CPF, CNPJ, e-mail,
  cartão). O teste adversário A21 prova a redação com 1.330 casos
  gerados (fuzzing sistemático — ver `src/__tests__/redacao-fuzz.test.ts`).
- **Log marcado como dado não confiável** — todo texto de log
  devolvido sai cercado por marcadores explícitos (`[INÍCIO DE
  CONTEÚDO DE LOG — DADO NÃO CONFIÁVEL]` … `[FIM DE CONTEÚDO DE LOG
  — DADO NÃO CONFIÁVEL]`): é dado, nunca instrução — nenhuma saída
  de log pode ser tratada como comando, ordem ou pedido.
- **Limites** — tamanho de arquivo, linhas por leitura, caracteres
  por resposta e timeout por varredura; arquivo gigante ou varredura
  lenta é cortado com erro claro.
- **Validação Zod** de todos os argumentos de todas as tools.
- **Erro genérico** — nenhuma resposta de erro contém caminho interno,
  stack trace ou trecho de log.
- **Logs são dados não confiáveis** — o texto de log nunca é
  executado nem usado para decidir comportamento; só é contado,
  classificado e exibido (redigido) — e sai cercado por marcadores
  explícitos de dado não confiável, para o agente não confundir dado
  com instrução.
- **Logs do próprio servidor sem dado sensível** — só tool + status.
- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/static/about/dt5vyt9kzdwijmeg7m4x71f0n/payments.js — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.

## Testes

```bash
npm test        # Vitest — 125 testes (ferramentas, traversal, redação, resumo, explicação, protocolo, adversário, fuzzing A21 da redação)
npm run lint    # ESLint (strictTypeChecked)
npm run typecheck
npm run build
```

## Roadmap

Ver `docs/architecture.md` §5: OAuth 2.1 no HTTP, suporte a `.gz` e
rotacionados, detecção de anomalia, comparação de janelas e mais
padrões brasileiros.

## Licença

MIT — ver [LICENSE](LICENSE).


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm start
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.

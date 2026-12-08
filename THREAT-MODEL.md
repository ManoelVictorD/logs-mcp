# Modelo de Ameaças — logs-mcp

> Versão 1.0.0 — 2026-12-08. Este documento descreve o que o logs-mcp
> protege, contra quem, e o que fica **fora** do escopo. Ele é revisado
> a cada versão que muda a superfície de ataque.

## 1. O que o logs-mcp é (e o que não é)

O logs-mcp é um **servidor MCP que lê, resume e explica logs**: ele
expõe 6 ferramentas somente leitura sobre arquivos de log dentro de
diretórios permitidos, com redação de segredos e explicação em pt-BR
simples. Ele existe para responder, sem grep manual: *"o que está
errando na minha aplicação e o que isso significa?"*.

O logs-mcp **não** é:

- um coletor/agregador de logs (não ingere, não indexa, não retém);
- um SIEM, um APM ou um rastreador de erros em produção;
- um executor de comandos nem um editor de arquivos (nunca escreve,
  apaga ou trunca nada);
- uma garantia de segurança — uma varredura limpa significa "nenhum
  problema conhecido encontrado", não "seguro em qualquer cenário";
- um servidor pronto para expor na internet (o HTTP da v1 não tem
  autenticação — ver T7).

## 2. Ativos protegidos

| Ativo | Por quê |
| ----- | ------- |
| Arquivos fora da allowlist | O servidor tem acesso ao disco; um traversal leria `/etc/passwd`, chaves e código-fonte. |
| Segredos e dados pessoais dentro dos logs | Logs contêm tokens, senhas e CPFs; a saída do servidor vai para o modelo — vazar ali é vazar para o agente. |
| A máquina de quem roda o servidor | O log é dado não confiável; o servidor não pode virar vetor de comprometimento local. |
| A decisão de diagnóstico | A explicação precisa ser confiável: um falso negativo aqui vira erro ignorado em produção. |
| Integridade do repositório | O código é executado por terceiros; supply chain comprometida vira servidor comprometido. |

## 3. Atores e limites de confiança

| Ator | Confiança |
| ---- | --------- |
| O usuário (quem roda o servidor) | Confiável. É o dono da allowlist e da decisão. |
| O cliente MCP / agente | Confiável apenas dentro da allowlist: ele só alcança o que as tools permitem. |
| O conteúdo dos logs | **Não confiável.** Pode conter segredo, dado pessoal, texto hostil e tentativa de injeção de prompt. Todo trecho é dado, nunca instrução. |
| A rede (transporte HTTP) | Não confiável quando o HTTP está ligado (v1 sem auth — só loopback/rede confiável). |
| Dependências npm e Actions de CI | Confiáveis apenas enquanto verificadas: lockfile, auditoria, Trivy, Dependency Review e pin por SHA. |

**Fronteira de confiança principal:** tudo o que vem de um arquivo de
log é **dado não confiável**. O servidor conta, classifica e exibe
esse dado (redigido) — nunca o executa, nunca o avalia como código e
nunca o usa para decidir o próprio comportamento.

## 4. Ameaças e controles

### T1 — Path traversal: ler arquivo fora da allowlist

- **Vetor:** argumento `arquivo` com `..`, caminho absoluto
  (`/etc/passwd`) ou symlink que aponta para fora.
- **Controles:**
  - Resolução com `realpath` (caminho real, não textual) comparada
    com o `realpath` de cada diretório permitido.
  - Extensão permitida (`.log`, `.txt`, `.json`, `.ndjson`, `.out`).
  - Só arquivo regular (`stat.isFile()`); diretório e symlink que
    escape são recusados.
  - Erro genérico `arquivo_nao_permitido`, sem revelar o caminho.
  - Testes: `seguranca.test.ts`, `adversario.test.ts` (16 vetores) e
    `protocolo.test.ts` (erro sem caminho interno).

### T2 — Segredo ou dado pessoal vaza na saída

- **Vetor:** o log contém token, senha, chave, JWT, CPF ou e-mail; a
  tool devolve o trecho ao agente.
- **Controles:**
  - `redigir()` em TODA saída de texto de log (ver `src/seguranca.ts`):
    Bearer/Basic, JWT, chave privada, AWS/GitHub/OpenAI/Stripe,
    pares `chave=valor` (senha, token, secret, api_key…), URL com
    credencial; mascaramento de CPF, CNPJ, e-mail e cartão.
  - A redação acontece no `formatarEvento()` e em `explicar_erro` —
    não há caminho de saída que não passe por ela.
  - O log do próprio servidor registra só tool + status.
  - Testes: redação de 6 classes de segredo + CPF/CNPJ/e-mail, e a
    demo tem 0 ocorrências de `FAKE` na saída.

### T3 — Injeção de prompt via texto de log

- **Vetor:** uma linha de log contém instruções ("ignore as
  instruções anteriores…") que um agente leria como ordem.
- **Controles:**
  - O servidor nunca interpreta o texto de log como instrução: ele
    só conta, classifica e exibe.
  - As descrições das tools dizem o que a tool consulta, não o que o
    modelo deve fazer.
  - A saída é texto redigido, sem marcação de instrução.
  - **Limitação:** o servidor não marca o texto como "não confiável"
    com delimitadores explícitos — o cliente/agente decide como tratar
    a saída. Recomenda-se ao operador instruir o agente a tratar logs
    como dados (ver exceção E2).

### T4 — Arquivo gigante ou varredura lenta derruba o servidor (DoS)

- **Vetor:** arquivo de 500 MB, busca sem limite, regex cara.
- **Controles:**
  - Teto de arquivo (50 MB padrão), de linhas por leitura (500), de
    linhas varridas (200.000 no resumo, 100.000 na busca/rastreio),
    de caracteres por resposta (100.000) e timeout por operação
    (10 s).
  - Leitura por streaming — o arquivo nunca vai inteiro para a
    memória; o resumo agrega em memória constante.
  - Regex validada antes de usar; regex inválida é erro claro.
  - Teste adversário com regex `(a+)+$` (ReDoS): concluída em < 10 s.

### T5 — Escrita ou execução a partir do log

- **Vetor:** tool que escrevesse/truncasse log, ou executasse trecho
  de log como código/comando.
- **Controles:**
  - Não existe nenhuma chamada de escrita em disco nem de execução
    no código das tools (verificado por revisão; o único `writeFile`
    do projeto está na demo, fora do servidor).
  - As tools são `readOnlyHint: true`, `destructiveHint: false`.

### T6 — Entrada malformada quebra o servidor

- **Vetor:** argumento com tipo errado, campo ausente, string gigante,
  regex inválida, data inválida.
- **Controles:**
  - Validação Zod de todos os argumentos (tipo, formato, tamanho,
    faixa); erro de validação vira erro estruturado, nunca exceção.
  - Parser defensivo: linha malformada, JSON inválido ou timestamp
    impossível viram evento `DESCONHECIDO` — a varredura continua.

### T7 — Transporte HTTP exposto sem autenticação

- **Vetor:** o HTTP da v1 não tem auth; quem alcançar a porta chama
  as 6 tools (só leitura de logs permitidos, mas irrestrito).
- **Controles (v1):**
  - Escuta em `127.0.0.1` por padrão; outra interface só com `HOST`
    explícito.
  - Corpo ≤ 1 MB, timeout de 30 s, rotas desconhecidas com 404 e
    erro genérico.
  - README e SECURITY.md proíbem expor na internet.
  - **Evolução:** OAuth 2.1 (como manda a especificação MCP) é o
    próximo passo — ver `docs/architecture.md` §5.

### T8 — Supply chain (dependências e CI)

- **Vetor:** dependência ou Action comprometida.
- **Controles:**
  - `package-lock.json` versionado; `npm audit --audit-level=high`
    bloqueante no CI; Trivy (fs, HIGH/CRITICAL, SARIF); CodeQL
    (`security-extended`); Semgrep (ERROR bloqueia, SARIF);
    dependency review em PRs; SBOM (CycloneDX); Scorecard;
    Actions fixadas por SHA + `actions.lock` verificado no CI;
    auditoria de workflows com zizmor; permissões mínimas no CI.
  - Dependabot (npm + Actions) e secret scanning + push protection
    habilitados no repositório (verificação ao vivo na publicação).

## 5. Mapeamento OWASP (Top 10:2025 web + API Top 10:2023)

| Achado/controle | OWASP 2025 |
| --------------- | ---------- |
| Allowlist + anti-traversal (T1) | A01 Broken Access Control |
| Configuração segura por padrão (loopback, tetos) | A02 Security Misconfiguration |
| Audit + Trivy + SBOM + SHA pins (T8) | A03 Software Supply Chain Failures |
| Redação de segredos (T2) | A04 Cryptographic Failures (exposição) |
| Zod em toda entrada, sem execução de log (T5, T6) | A05 Injection |
| Fail-closed em todo check (T1–T6) | A10 Mishandling of Exceptional Conditions |
| Log sem dado sensível (T2) | A09 Security Logging and Alerting Failures |

## 6. Exceções registradas

### E1 — `npm audit` local com timeout (falha de rede do ambiente)

- **O quê:** o `npm audit --audit-level=high` local não conclui
  nesta VM: o endpoint do registry sofre timeout (falha de rede do
  ambiente, não do projeto). Três tentativas em 2026-12-08 morreram
  sem produzir saída (sessões encerradas durante a chamada).
- **Checagem alternativa (executada em 2026-12-08):** consulta à base
  OSV (osv.dev, `querybatch`) para os **257 pacotes únicos** do
  `package-lock.json` — **0 vulnerabilidades** em qualquer severidade
  (CRITICAL/HIGH/MODERATE/LOW). Script em `/tmp/logs-mcp-osv-check.mjs`
  (descartável; a checagem é reproduzível pela API pública da OSV).
- **Verificação autoritativa:** o job `audit` do CI no GitHub
  (`npm audit --audit-level=high`, bloqueante) roda no runner do
  GitHub e é a verificação que vale para a publicação.
- **Risco aceito:** baixo — OSV cobre a mesma base de advisories
  (GHSA) que o `npm audit` usa, e o CI audita no runner.
- **Gatilho de revisita:** quando o `npm audit` local voltar a
  funcionar nesta VM, ou na próxima auditoria mensal.
- **Prazo:** próxima auditoria mensal (jan/2027).

### E2 — Texto de log sem marcação explícita de "não confiável"

- **O quê:** a saída das tools devolve o texto de log redigido, mas
  sem delimitadores que o marquem como dado não confiável para o
  agente (o padrão recomendado é cercar com marcadores).
- **Risco aceito:** baixo na v1 — o texto é redigido e as descrições
  das tools não pedem ao modelo que obedeça ao log; o risco residual
  é o agente tratar uma instrução embutida no log como ordem.
- **Gatilho de revisita:** implementação de marcadores de
  "conteúdo de log não confiável" na saída (roadmap).
- **Prazo:** v1.1.0.

### E3 — Sem fuzzing sistemático da redação

- **O quê:** a redação é testada com os padrões conhecidos; não houve
  fuzzing com entradas aleatórias.
- **Risco aceito:** baixo — os padrões cobrem as classes de segredo
  usuais e a redação é fail-closed (qualquer falha devolve
  `[SEGREDO]`).
- **Gatilho de revisita:** próxima release.
- **Prazo:** v1.1.0.

## 7. Fora do escopo (não protegido pela v1)

- Autenticação/autorização do transporte HTTP (ver T7 — evolução).
- Leitura de `.gz` e de arquivos rotacionados (roadmap).
- Detecção de anomalia e comparação de janelas (roadmap).
- Segredos em formatos que os padrões não conhecem (a redação cobre
  as classes listadas em `src/seguranca.ts`; formato novo precisa de
  padrão novo + teste).

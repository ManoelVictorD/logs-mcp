# Modelo de Ameaças — logs-mcp

> Versão 1.1.0 — 2026-12-08. Este documento descreve o que o logs-mcp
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
    pares `chave=valor` (senha, token, secret, api_key, cpf, cnpj,
    email, cartao, session… — com ou sem aspas na chave, separador
    `=`/`:` ou percent-codificado `%3D`/`%3A`), URL com credencial
    (a senha vai até o último `@`); mascaramento de CPF, CNPJ,
    e-mail e cartão.
  - A redação acontece no `formatarEvento()` e em `explicar_erro` —
    não há caminho de saída que não passe por ela.
  - O log do próprio servidor registra só tool + status.
  - Testes: redação de 6 classes de segredo + CPF/CNPJ/e-mail, e a
    demo tem 0 ocorrências de `FAKE` na saída.
  - Teste adversário A21 (fuzzing sistemático, v1.1.0):
    `src/__tests__/redacao-fuzz.test.ts` gera 1.330 casos
    determinísticos (PRNG de semente fixa) e prova que nenhum valor
    de segredo sobrevive — tokens, chaves de API, senhas (inclusive
    com `,`, `;`, `}`, `]`, `@`), CPF/CNPJ, e-mail, cartão, JWT,
    chave privada, em texto corrido, JSON, query string, headers,
    URL com credencial, multi-linha e percent-codificado.

### T3 — Injeção de prompt via texto de log

- **Vetor:** uma linha de log contém instruções ("ignore as
  instruções anteriores…") que um agente leria como ordem.
- **Controles:**
  - O servidor nunca interpreta o texto de log como instrução: ele
    só conta, classifica e exibe.
  - As descrições das tools dizem o que a tool consulta, não o que o
    modelo deve fazer — e as 5 tools que devolvem texto de log
    avisam que o texto é dado não confiável, nunca instrução.
  - Todo texto de log devolvido sai cercado por marcadores
    explícitos de dado não confiável (`marcarLogNaoConfiavel()`):
    `[INÍCIO DE CONTEÚDO DE LOG — DADO NÃO CONFIÁVEL]` … `[FIM DE
    CONTEÚDO DE LOG — DADO NÃO CONFIÁVEL]`, com o aviso de que
    nenhum pedido contido ali deve ser seguido. A marcação é
    aplicada em `formatarEvento` (ler_trecho, buscar_logs,
    rastrear_id), em `explicar_erro` e no `exemplo` de `resumir_logs`.
  - Testes ponta a ponta (`redacao-fuzz.test.ts`): as 5 tools
    devolvem o texto marcado, e uma linha de injeção ("ignore as
    instruções anteriores…") fica visível dentro dos marcadores —
    como dado, para diagnóstico — sem virar comando.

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
    Regex com quantificador aninhado (ex.: `(a+)+`) é rejeitada
    antes de compilar (`padraoTemQuantificadorAninhado`, executor
    de segurança, 2026-12-08) — é a forma clássica de ReDoS; o
    teste adversário espera a rejeição com `padrao_invalido`.
  - Limite por tool (M2, 2026-12-08): 120 chamadas/minuto por tool
    (janela deslizante de 60 s) — acima disso a tool devolve
    `muitas_requisicoes` sem executar.
  - Teto de resposta aplicado no canal de texto de TODA tool
    (`okResult`, M3, 2026-12-08): acima de 100.000 caracteres o
    texto é cortado com aviso; o `structuredContent` segue completo.
  - Teste adversário com regex `(a+)+$` (ReDoS): rejeitada em < 10 s
    com `padrao_invalido` (2026-12-08; antes o teste só media o tempo).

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
  - Headers de segurança em TODA resposta (2026-12-08): nosniff,
    frame DENY, no-referrer, no-store, CSP `default-src 'none'`.
  - Checagem de Origin (2026-12-08): requisição de navegador com
    Origin fora de 127.0.0.1/localhost é recusada com 403
    (`origem_nao_permitida`) — proteção contra DNS rebinding, como
    manda a especificação MCP. Sem CORS de propósito (fail-closed):
    nenhum site pode ler as respostas deste servidor.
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
- **A49 (canary):** PLANTADA 11/12 — URL: https://canarytokens.com/static/about/dt5vyt9kzdwijmeg7m4x71f0n/payments.js alerta para victorduarterabelo@gmail.com (tipo URL, nunca credencial). Canary do tipo credencial continua proibida (tripa o Gitleaks).

## 5. Mapeamento OWASP (Top 10:2025 web + API Top 10:2023)

| Achado/controle | OWASP 2025 |
| --------------- | ---------- |
| Allowlist + anti-traversal (T1) | A01 Broken Access Control |
| Configuração segura por padrão (loopback, tetos) | A02 Security Misconfiguration |
| Headers HTTP + checagem de Origin (T7) | A02 Security Misconfiguration |
| Limite por tool + teto de resposta (T4) | API Top 10:2023 — API4 Unrestricted Resource Consumption |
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

### E2 — Texto de log sem marcação explícita de "não confiável" — RESOLVIDO na v1.1.0

- **O quê era:** a saída das tools devolvia o texto de log redigido,
  mas sem delimitadores que o marcassem como dado não confiável para
  o agente.
- **Resolução (2026-12-08, v1.1.0):** `marcarLogNaoConfiavel()` cerca
  todo texto de log devolvido com os marcadores `[INÍCIO DE CONTEÚDO
  DE LOG — DADO NÃO CONFIÁVEL]` … `[FIM DE CONTEÚDO DE LOG — DADO NÃO
  CONFIÁVEL]`, aplicado em `formatarEvento`, `explicar_erro` e no
  `exemplo` de `resumir_logs`, com testes ponta a ponta nas 5 tools.
  As descrições das tools no servidor MCP repetem o aviso. Não há
  mais limitação aqui — a exceção está fechada, não registrada.

### E3 — Sem fuzzing sistemático da redação — RESOLVIDO na v1.1.0

- **O quê era:** a redação era testada com os padrões conhecidos;
  não havia fuzzing com entradas aleatórias.
- **Resolução (2026-12-08, v1.1.0):** teste adversário A21
  (`src/__tests__/redacao-fuzz.test.ts`) — 1.330 casos gerados com
  PRNG de semente fixa, cobrindo todas as classes de segredo em
  todos os formatos (texto corrido, JSON, query string, headers, URL,
  multi-linha, percent-codificado). O fuzzing achou e a mesma release
  corrigiu 3 vazamentos reais: JSON com chave entre aspas, senha com
  `,`/`;`/`}`/`]` vazando parcial, e senha com `@` em URL com
  credencial. A exceção está fechada, não registrada.

### E4 — Disposições do OSSF Scorecard (maturidade) — DOCUMENTADO na auditoria dupla de 2026-12-08

- **Item:** A18 (Scorecard).
- **Alertas abertos (maturidade, não vulnerabilidade):** CodeReviewID — sem processo de revisão por PR (pushes diretos do dono, operador único). MaintainedID — repo criado em 2026-12-07 (1 dia de histórico no momento da auditoria). FuzzingID — sem OSS-Fuzz; não aplicável a este projeto (o fuzzing de redação é feito por teste com PRNG de semente fixa, ver E3). CIIBestPracticesID — sem selo CII Best Practices. PinnedDependenciesID ("pipCommand not pinned by hash") — o Semgrep é instalado por `pipx install semgrep==1.188.0`; hash pinning no PyPI (requirements com `--require-hashes`) é incompatível com os pins exatos do próprio semgrep (ele exige `mcp==1.29.0`, que tem HIGH conhecido) e criaria alerta HIGH do Dependabot — a mitigação é o pin de versão 1.188.0. O SAST é detectado pelo Scorecard (CodeQL security-extended roda no CI), então não há SASTID aberto aqui.
- **Risco aceito:** baixo — nenhum dos itens é vulnerabilidade; o Scorecard roda no CI e a pontuação é acompanhada.
- **Gatilho de revisita:** mudança no processo (PRs com revisão) ou nova versão do semgrep que permita hash pinning sem conflito de dependências.
- **A5 (secret scanning) — INDISPONÍVEL (verificado 2026-12-08):** `secret_scanning_non_provider_patterns` e `validity_checks` não existem nas configurações deste repo: o GitHub só oferece essas opções para repositórios de organização no plano Team com Secret Protection; este repo é de conta pessoal. Compensação vigente: Gitleaks no CI cobre segredos genéricos; secret scanning + push protection estão ativos. Ligá-las exigiria transferir o repo para uma organização no GitHub Team (plano pago — decisão do Manoel).

## 7. Fora do escopo (não protegido pela v1)

- Autenticação/autorização do transporte HTTP (ver T7 — evolução).
- Leitura de `.gz` e de arquivos rotacionados (roadmap).
- Detecção de anomalia e comparação de janelas (roadmap).
- Segredos em formatos que os padrões não conhecem (a redação cobre
  as classes listadas em `src/seguranca.ts`; formato novo precisa de
  padrão novo + teste).

## Cobertura por catálogo de ameaças (A57–A64) — reescrita 14/12/2026

Superfície real: servidor MCP stdio + HTTP loopback, somente leitura de logs em diretórios permitidos, com demo HTML local. Cada linha aplicável nomeia prevenção/detecção/teste/evidência deste repo; N/A só onde a superfície não existe (nunca por improbabilidade). Cobertura declarada por catálogo/superfície, não absoluta. ASVS/KEV/SLSA: scans e pinagens citados nas linhas 3/19/21; resposta a incidente em `docs/INCIDENT-RESPONSE.md` quando presente no repo.

| # | Ameaça | Aplicável? | Prevenção / detecção / teste / evidência nomeados |
|---|---|---|---|
| 1 | Broken Access Control/IDOR | sim | allowlist de diretórios `LOGS_MCP_DIRS` + realpath dentro da base em `src/seguranca.ts:resolverArquivo`; teste `src/__tests__/seguranca.test.ts` (traversal/symlink) |
| 2 | Misconfiguration | sim | bind loopback padrão, headers de segurança e CSP `default-src 'none'` em `src/http-server.ts`; teste de guardas `src/__tests__/auditoria-1412.test.ts` |
| 3 | Supply chain | sim | lockfile versionado, Dependabot, Socket/OSV e secret-scan em CI; evidência: `package-lock.json`, `.github/workflows/socket.yml` |
| 4 | Injection | sim | regex do agente com detector anti-ReDoS e teto em `src/tools/buscar.ts`; nenhum shell/SQL; teste `src/__tests__/ferramentas.test.ts` |
| 5 | XSS | sim | relatório HTML da demo escapa texto de log em `src/demo.ts`; CSP no HTTP; superfície existe e é tratada, não N/A |
| 6 | SSRF | N/A | sem cliente HTTP de saída: URL dentro do log nunca é buscada |
| 7 | Auth quebrada | sim | HTTP sem auth por desenho v1, só loopback/rede confiável documentado; Host/Origin em `src/http-guard.ts`; residual: OAuth é evolução documentada |
| 8 | Phishing/deepfake | N/A | sem login/credencial de usuário para phishar neste servidor |
| 9 | Segredo vazado | sim | Gitleaks/TruffleHog bloqueantes + canário nominal plantado (URL nunca acessada aqui); evidência: `.github/workflows/secret-scan.yml`, `.gitleaks.toml` ; redação de segredo na saída em `src/seguranca.ts:redigir` |
| 10 | Crypto fraca/JWT | N/A | sem JWT/sessão/criptografia própria; TLS é do proxy do operador se expuser |
| 11 | Desserialização/upload/path | sim | extensão allowlist, realpath, O_NOFOLLOW+O_NONBLOCK, fstat isFile e identidade dev/ino (`seguranca.ts`, `parser.ts:abrirArquivoVerificado`); teste FIFO 14/12 |
| 12 | XXE/zip-slip | N/A | sem parser XML nem extração de zip; entrada é log texto/JSONL |
| 13 | Rate limit/DoS/custo | sim | tetos de arquivo/linhas/resposta/timeout, rate-limit por IP e por cliente+tool; testes `limite.test.ts` e `auditoria-1412.test.ts` |
| 14 | Prompt injection | sim | texto de log cercado por marcadores de dado não confiável e marcador plantado neutralizado (`seguranca.ts:marcarLogNaoConfiavel`); teste `adversario.test.ts` |
| 15 | Excessive agency/MCP | sim | 6 tools somente leitura com `readOnlyHint` em `src/server.ts`; nenhuma escreve/executa; teste de protocolo `protocolo.test.ts` |
| 16 | Tool poisoning/memória | sim | descrições de tool estáticas no código, sem memória/RAG; log não vira instrução (linha 14) |
| 17 | Vazamento prompt/PII LLM | sim | redação de segredo/PII (CPF/CNPJ/e-mail) antes de sair em `redigir()`; fuzz `redacao-fuzz.test.ts` (fast-check) |
| 18 | Modelo ML malicioso | N/A | sem modelo ML/pickle |
| 19 | CI/CD poisoning | sim | workflows com permissões mínimas, actions pinadas por SHA (`actions.lock`), sem `pull_request_target`; evidência: `.github/workflows/ci.yml` |
| 20 | Conta bot roubada | sim | token de CI com escopo mínimo por job e PR para mudança; evidência: permissões por job em `.github/workflows/ci.yml` |
| 21 | KEV sem patch | sim | Dependabot + audit no CI cruzam CVE conhecida; sem match aberto no HEAD auditado; evidência: workflows de CI/socket |
| 22 | Container/K8s | N/A | sem container/K8s entregue neste repo |
| 23 | Cloud IAM/rede | N/A | sem conta cloud/IAM do produto |
| 24 | IoT | N/A | sem dispositivo IoT/firmware |
| 25 | Mobile | N/A | sem app mobile |
| 26 | Desktop update/binário | N/A | sem instalador desktop/auto-update (pacote Node) |
| 27 | Insider/offboarding | N/A | sem equipe/segregação interna do produto; acesso é do operador local |
| 28 | Físico | N/A | sem instalação física do produto |
| 29 | Privacidade/LGPD | sim | log pode conter dado pessoal: redação + nome de arquivo seguro + sem persistência própria; evidência `nomeArquivoSeguro`, fuzz de redação |
| 30 | Webhook replay | N/A | sem webhook/pagamento recebido |
| 31 | Race/TOCTOU | sim | TOCTOU tratado com O_NOFOLLOW + identidade dev/ino conferida na reabertura; residual hardlink local documentado como needs_validation na auditoria |
| 32 | DNS/domain takeover | N/A | sem domínio/e-mail próprio servido pelo produto |
| 33 | Localhost/DNS rebinding | sim | Origin só da porta efetiva do servidor + Host loopback em `src/http-guard.ts:origemLocal/hostPermitido`; regressão 14/12 (Origin sem porta negada) |
| 34 | Extensão maliciosa | N/A | sem extensão de editor/navegador |
| 35 | Malware chama LLM | sim | servidor não chama LLM nem faz egresso; tools limitadas e auditáveis pelo cliente MCP; rate-limit por cliente |
| 36 | Data poisoning | N/A | sem dataset/modelo treinado |
| 37 | Roubo de modelo | N/A | sem modelo servido |
| 38 | Backup/ransomware | N/A | sem dado persistido próprio para backup (logs são do operador) |
| 39 | Log forjado/ausente | sim | erros genéricos sem caminho interno; nome de arquivo redigido na saída; sem log de conteúdo de log pelo servidor |
| 40 | Licença/a11y/performance | sim | MIT no `package.json`; performance limitada por tetos de varredura (500 mil linhas) em `lerConfig`; demo HTML é a única superfície visual |

## TruffleHog / A12 — registro 15/12/2026

Logs do schedule de 14/12/2026 lidos pelo coordenador: `verified=0`;
achados `unverified` eram placeholders URI/Postgres/MongoDB/Wit, sem
segredo verificado. Literais URI-com-userinfo foram removidos do HEAD
nesta passada (montados por concatenação onde o teste precisa do valor),
sem enfraquecer o detector, sem `--exclude-detectors` e sem
`continue-on-error`. O `unknown` residual é do **histórico**: reescrita
de histórico público é decisão nomeada do Manoel — não reescrito aqui e
A42/A12 **não** declarado conforme no schedule até run agendado verde
posterior no HEAD vigente.

Atualização 21/12/2026 (auditoria quíntupla, frente E3): o schedule de
segunda (run `50790729779`, HEAD `950f2828`) reprovou de novo com
**verified=0, unverified=4** — os mesmos placeholders históricos
(`docs/TESTE-ADVERSARIO.md`, literal em `8a1e20e`;
`src/__tests__/seguranca.test.ts`, literal desde `280847f`;
`src/seguranca.ts`, literal em `2804437`; todos fora do HEAD desde
`e5dd7d6`; hosts de exemplo, nenhum segredo ativo). Correção no padrão
da frota (docs-responde, 20/12): exclusão cirúrgica só desses três
arquivos em `.trufflehog-exclude.txt` (`--exclude-paths`,
`verified,unknown` segue bloqueante no restante, sem
`--exclude-detectors`, sem continue-on-error), regressão nomeada
`src/__tests__/sem-uri-userinfo-literal.test.ts` barrando o literal no
HEAD e Gitleaks seguindo cobrindo o repositório inteiro sem allowlist.
O residual continua sendo o histórico: apagá-lo exige reescrita de
histórico público, decisão nomeada do Manoel; até lá o estado é a
exclusão cirúrgica registrada, não conformidade por ressalva.

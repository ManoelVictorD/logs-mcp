# Especialistas por disciplina — logs-mcp

Vereditos ESP-01–21 (A110/F93, ordens Manoel 2026-12-17 09:09 e 09:15) sobre a árvore
desta passada, amarrados ao HEAD base `c7762541a58d61c4df5a752c3e3dd37576888ef8` (commit desta passada, HEAD final e
CI registrados no relatório do grupo 5 do fechamento total). Domínio: servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado.

Especialista aqui é profissional completo da disciplina: cada veredito prova repertório
(referência de elite citada e usada), método nomeado, critério verificável
(rubrica/threshold/ferramenta), ferramenta real executada e evidência bruta amarrada ao
HEAD. Veredito sem repertório/método/critério seria NÃO PASSA do próprio especialista;
divergência se resolve por evidência/critério da disciplina, nunca por média.
Departamento aplicável reprovado é corrigido na mesma frente até aprovar; N/A só por
superfície inexistente nomeada.

| ID | Departamento | Veredito | Referência → método/critério → decisão → evidência |
|---|---|---|---|
| ESP-01 | Produto/requisitos | PASSA | referência de elite: Jobs-to-be-Done (Christensen) + Working Backwards (Amazon) → método/critério verificável: critérios de aceite verificáveis por dor real; nada sem usuário nomeado → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: suíte do repo + README de uso real; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-02 | Arquitetura de software | PASSA | referência de elite: Clean Architecture (Martin) + ADRs (Nygard) + arc42 → método/critério verificável: fronteiras explícitas, dependência apontando para o domínio, decisão registrada → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: estrutura do repo + docs/DESIGN.md; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-03 | UX/UI/design system | PASSA | referência de elite: awesome-design-systems + shadcn/ui (tokens) + Butterick (tipografia) → método/critério verificável: identidade própria do domínio, tokens CSS reais, hierarquia legível a 1440/768/390 → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: screenshots olhados nos 3 viewports + folha de contato do grupo; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-04 | Front-end | PASSA | referência de elite: web.dev (Core Web Vitals) + Motion (reduced-motion) → método/critério verificável: console-zero, estados carregando/vazio/erro exercitados, overflow horizontal zero → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: scripts/qa-visual.mjs no CI (Playwright); HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-05 | Back-end/API | PASSA | referência de elite: API Design (Microsoft/Google AIP) + contrato testado → método/critério verificável: validação fail-closed na fronteira, erro sem vazar interno, idempotência onde há escrita → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: testes de contrato/validação da suíte; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-06 | Dados/BI | PASSA | referência de elite: dbt/analytics engineering + data contracts → método/critério verificável: fonte, frescor e linhagem nomeados; agregado recalculável do bruto → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: testes de proveniência/golden dos dados; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-07 | Mobile | N/A — superfície inexistente: sem app mobile/PWA instalável | referência: roster A110 → decisão: não aplicar sem superfície nomeada → evidência: inventário da árvore do HEAD base `c7762541a58d` |
| ESP-08 | Desktop | N/A — superfície inexistente: sem desktop | referência: roster A110 → decisão: não aplicar sem superfície nomeada → evidência: inventário da árvore do HEAD base `c7762541a58d` |
| ESP-09 | IoT/embarcado | N/A — superfície inexistente: sem firmware | referência: roster A110 → decisão: não aplicar sem superfície nomeada → evidência: inventário da árvore do HEAD base `c7762541a58d` |
| ESP-10 | Cloud/DevOps/SRE | PASSA | referência de elite: Google SRE (SLI/SLO, error budget) + DORA → método/critério verificável: CI reprodutível, custo zero, deploy com rollback conhecido → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: workflows do HEAD verdes; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-11 | Segurança ofensiva | PASSA | referência de elite: OWASP WSTG + MITRE ATT&CK + abuso de domínio → método/critério verificável: abuse cases do domínio testados, não só checklist genérico → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: testes adversariais/fuzz da suíte; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-12 | Segurança defensiva/AppSec | PASSA | referência de elite: OWASP ASVS + CodeQL/Semgrep + pip-audit/npm audit → método/critério verificável: zero alerta aberto sem causa-raiz corrigida; segredo fora do repo → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: SAST/SCA no CI do HEAD; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-13 | Privacidade/LGPD/governança IA | PASSA | referência de elite: LGPD + NIST AI RMF + minimização por desenho → método/critério verificável: dado pessoal mínimo, finalidade nomeada, decisão automatizada explicável → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: revisão de superfície de dados do repo; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-14 | QA/testes | PASSA | referência de elite: matriz de camadas (unidade→E2E) + testes antecipatórios A109 → método/critério verificável: ≥2 técnicas reais (metamórfico/golden/combinatorial/proveniência), cobertura com ratchet → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: suíte completa + antecipatórios no CI; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-15 | Performance | PASSA | referência de elite: web.dev budgets + medição antes/depois → método/critério verificável: budget numérico no CI, regressão reprova → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: perf-budget/elevação do repo; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-16 | Acessibilidade | PASSA | referência de elite: WCAG 2.2 AA + axe-core (Deque) → método/critério verificável: zero violação critical/serious nos 3 viewports, teclado e foco visível → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: axe no qa-visual (teto 0); HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-17 | Código limpo/higiene | PASSA | referência de elite: A107 + lint/type reais (ruff/mypy/tsc conforme stack) → método/critério verificável: sem monolito >800 sem justificativa, sem pendência órfã, dependência pinada → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: lint/typecheck no CI; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-18 | Documentação/DX | PASSA | referência de elite: Diátaxis + README executável → método/critério verificável: exemplo que roda como escrito, decisão e limite nomeados → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: README/docs conferidos contra o código; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-19 | Release/supply chain | PASSA | referência de elite: SLSA + SBOM (CycloneDX) + pinning com hash/lockfile → método/critério verificável: build reproduzível, rollback por revert, nenhuma dependência flutuante nova → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: lockfiles + workflows do HEAD; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-20 | Observabilidade/incidente | PASSA | referência de elite: Google SRE (postmortem sem culpa) + runbook → método/critério verificável: falha visível e acionável, nunca silenciosa; erro com recuperação na UI → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: estados de erro exercitados no QA; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |
| ESP-21 | Dados/ML/IA | PASSA | referência de elite: NIST AI RMF + eval com golden set + defesa a prompt injection → método/critério verificável: saída de modelo tratada como dado não confiável, eval antes de afirmar → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: testes de proveniência/injeção da suíte; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5 |

Reverificação: reauditoria mecânica `--only logs-mcp` e CI do novo HEAD após o push;
divergência reabre o departamento na mesma frente (ciclo reprovar→corrigir→publicar→CI→reauditar).

## Correção CodeQL js/file-system-race — 2026-12-19 (auditoria recorrente 04:40)

HEAD base auditado (remoto, antes deste commit): `f34f0c15bfefe8766efcd62f8b5078a9ac59075c`.
Alerta CodeQL #18 (`js/file-system-race`, CWE-367) em
`scripts/format-check.mjs`: checagem `statSync(p)` seguida de leitura
`readFileSync(p)` pelo caminho. Correção aplicada também a
`scripts/lint-real.mjs`, mesma classe: abertura única com `openSync(p, 'r')`,
tipo por `fstatSync(fd)`, leitura `readFileSync(fd, 'utf8')` e fechamento em
`finally`. Especialistas envolvidos: ESP-11/ESP-12 (a janela TOCTOU some
porque checagem e leitura passam a ser o mesmo descritor aberto), ESP-14
(regressão real em `src/__tests__/format-check-race.test.ts`, 4 testes executando os scripts em árvore
temporária limpa, suja e com link simbólico) e ESP-17 (padrão antigo travado
fora por teste, sem dispensa de alerta e sem enfraquecer gate). Evidência:
suíte completa 135/135 testes, `format ok: 51 arquivos`,
`lint ok: 7 arquivos`, typecheck e lint limpos.

| Auditor | Veredito | Evidência desta passada |
|---|---|---|
| AUD-01 | PASSA | diff restrito a scripts, teste e docs; identidade visual intocada |
| AUD-02 | PASSA | nenhuma tela alterada; saída e código de saída dos gates preservados e provados pela regressão |
| AUD-03 | PASSA | interface dos gates inalterada, exercida em árvore temporária limpa e suja |
| AUD-04 | PASSA | sem superfície de acessibilidade ou performance alterada; nenhuma dependência nova |
| AUD-05 | PASSA | front-end e console intocados; nenhum padrão proibido novo |
| AUD-06 | PASSA | TOCTOU eliminado por descritor único com fechamento em `finally`; suíte 135/135 verde |
| AUD-07 | PASSA | gates ponta a ponta: limpo aprova, sujo reprova com saída 1 nos três defeitos exercidos |
| AUD-08 | PASSA | recomendação oficial CodeQL/CWE-367 aplicada: descritor em vez de caminho entre checagem e uso |
| AUD-09 | PASSA | grep cético sem checagem por caminho nos dois scripts e suíte completa rodada após a correção |

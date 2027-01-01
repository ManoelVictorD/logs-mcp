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
| ESP-14 | QA/testes | PASSA | referência de elite: matriz de camadas (unidade→E2E) + testes antecipatórios A109 → método/critério verificável: ≥2 técnicas reais (metamórfico/golden/combinatorial/proveniência), cobertura com ratchet → decisão neste domínio (servidor MCP de logs + relatório HTML; log é dado não confiável, sempre escapado): aplicar o critério sem diminuir padrão, corrigindo na mesma frente o que reprovar → evidência bruta: suíte completa + antecipatórios no CI; HEAD base `c7762541a58d`, commit e CI desta passada no relatório do grupo 5. resolução ESP-14 2026-12-21: 11 linhas GAP da MATRIZ-TESTES fechadas (6 teste novo no CI, 2 evidência existente citada, 3 N/A por superfície); matriz sem GAP. |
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

## ESP-01 Produto: passada de 25/12/2026

Veredito ESP-01: PASSA nesta passada, amarrado ao HEAD base `f84619c53572a3215c13ebe9f52a398437f532d9` e ao commit filho direto desta passada, que contém este registro; o HEAD final publicado e o CI são conferidos no relatório do grupo F da passada de 25/12/2026 às 06:15. Aplicado em `docs/PRODUTO.md`: feature toggles com ciclo de vida ou N/A nomeado, árvore de oportunidade e solução com North Star sem telemetria afirmada, Kano com 10 itens nas classes obrigatória, desempenho, atrativa, indiferente e reversa, CD3 com 5 candidatos ordenados, pré-mortem com 5 causas com mitigação, sinal ou decisão e dono, mapeamento de suposições em desejabilidade, viabilidade e factibilidade e mapa de impacto de Gojko Adzic com ator, impacto, entregável e suposição testável. Nenhum número, usuário, métrica ou amostra inventado; hipótese registrada como hipótese. Vereditos existentes das demais disciplinas preservados sem alteração.

## ESP-01 Produto, passada de 28/12/2026

Base relida no remoto antes da edição: `d8d529d48aa2` (`d8d529d48aa2dbdc462114bbf9da4bce5fbea500`). Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia: teste de porta falsa com funcionalidade candidata específica deste produto, ponto de entrada honesto, hipótese e limiar de decisão definidos antes da exposição, registro do resultado declarado como não executado até a janela rodar e retirada da porta ao fim da janela; e sensibilidade de preço de Van Westendorp com conceito precificado e unidade de cobrança declarados antes da coleta, as quatro perguntas abertas, critério para resposta inválida, curvas acumuladas e faixa aceitável entre o ponto de barateza marginal e o ponto de encarecimento marginal, com ponto de indiferença e ponto ótimo só como referência de percepção e decisão cruzada com custo, margem e teste real de compra. Nenhum número, usuário, métrica, amostra ou preço inventado como fato; estimativa declarada como estimativa e coleta não executada registrada como tal. Vereditos existentes das demais disciplinas preservados sem alteração.

## ESP-08 a ESP-14, passada de 2026-12-28, frente B

Vereditos amarrados ao HEAD base `ee96d05f1bc0ad0bec21e683571b6321efc48c35` relido no remoto antes da edição. ESP-08 N/A nomeado: servidor MCP em TypeScript, sem desktop Electron. ESP-09 N/A nomeado: nenhum firmware ou dispositivo, a leitura é de arquivo de log na máquina de quem opera. ESP-10 PASSA: drenagem do HTTP com prazo de 8 segundos, ligada no servidor e provada por teste. ESP-11 N/A nomeado após busca no código: nenhuma ferramenta aceita destino de redirecionamento. ESP-12 PASSA: docs/BUILD-CONFIG.md amarrado às ferramentas reais do CI. ESP-13 PASSA: encarregado do artigo 41 indicado no PRIVACY.md a partir do fluxo de log com redação. ESP-14 PASSA: teste de lista de verificação sobre a redação de segredo e dado pessoal.

## ESP-15 a ESP-21 (2026-12-29)

| Prática | Veredito | Registro |
|---|---|---|
| ESP-15 imagem responsiva | N/A | Relatório de exemplo sem imagem de conteúdo |
| ESP-16 título por vista | PASSA | Título descritivo do relatório conferido |
| ESP-17 exceção não ignorada | PASSA | Avisos nomeados e fechamentos justificados |
| ESP-18 ambiente documentado | PASSA | .env.example completado e .gitignore fechado |
| ESP-19 revisão de dependência | PASSA | Conferida no CI, severidade alta bloqueia |
| ESP-20 alerta acionável | PASSA | Critério próprio no docs/SLO.md |
| ESP-21 esquema de dados de modelo | N/A | Redação por padrão, sem modelo servido |

A única página é o relatório de exemplo gerado pela demonstração,
feito de texto e tabelas de log resumido, sem imagem de conteúdo
para srcset e sizes (ESP-15). O título desse relatório já o nomeia
como relatório de exemplo do logs-mcp, único na vista única
(ESP-16). As capturas vazias da QA visual viraram aviso nomeado, e
os dois fechamentos de arquivo que descartavam o erro ganharam
justificativa no lugar, porque o veredito que importa é o de acesso
(ESP-17). O .env.example foi completado com as variáveis das
ferramentas de verificação e o .gitignore passou a barrar qualquer
variante do .env, com o exemplo preservado (ESP-18). Revisão de
dependência conferida no CI com bloqueio em severidade alta, pull
request apenas e SHA completo (ESP-19). O critério de chamado do SLO
é o vazamento sem redação e a leitura fora dos diretórios permitidos
(ESP-20). A redação de segredo segue padrão declarado e o resumo é
regra determinística, sem treino nem inferência, logo sem esquema de
modelo (ESP-21).

## ESP-01 Produto, passada de 30/12/2026

Base relida no remoto antes da edição: `7934e0ef2f1d` (`7934e0ef2f1d98fa877a60710731bbc4ad14dd6e`). Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia: análise conjunta de escolha com atributos e níveis reais deste produto, perfis completos combinados, proibição declarada antes de montar os perfis, tarefa de escolha com opção de não escolher nenhum, hipótese registrada antes da coleta, amostra alvo declarada como estimativa, utilidades parciais e importância relativa só após a coleta, simulação só dentro dos níveis testados e decisão cruzada com custo e teste real de compra. Registro declarado NÃO executado e sem coleta até rodar; nenhum número, demanda, preferência ou preço inventado como fato. Vereditos existentes das demais disciplinas preservados sem alteração.

## ESP-01 Produto, passada de 31/12/2026

Base relida no remoto antes da edição: `b99559c6ef60` (`b99559c6ef6011ea723cc2fc9d056cc3ed9d54c0`). Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia: priorização MoSCoW por prazo fixo (A194) com o marco de entrega deste produto nomeado e fechado, Must Have limitado a leitura somente dentro da lista de caminhos permitidos, com recusa de caminho fora dela e de travessia de diretório; redação de segredos em toda saída das ferramentas, antes de qualquer trecho de log sair do servidor; explicação do último erro em português simples, cobrindo os padrões brasileiros de Pix, NF-e, SEFAZ e certificado digital, esforço de Must Have em 55 por cento do prazo, abaixo do teto de sessenta por cento, Could Have em 20 por cento como contingência, e Won't Have this time com exclusão registrada para escrita, rotação ou apagamento de arquivo de log pelo servidor; leitura de log remoto em nuvem de terceiro com credencial guardada. Escopo cede e prazo não, reclassificação só com registro datado, e nenhum número de demanda, usuário ou preço afirmado como fato. Vereditos existentes das demais disciplinas preservados sem alteração.

## ESP-01 Produto, passada de 01/01/2027

Base relida no remoto antes da edição: `0f66a95eb0fe` (`0f66a95eb0fefb35bb26719747701a5aa1f1885c`). Aplicado em `docs/PRODUTO.md`, preservando tudo o que existia: pontuação RICE (A198) das iniciativas candidatas deste produto com alcance declarado como estimativa de planejamento, impacto na escala fixa, confiança por evidência, esforço em pessoas-mês, fórmula refeita, ordenação resultante com próximo passo sugerido por padrão brasileiro conhecido, cobrindo Pix, SEFAZ e certificado digital no topo e limiar de corte de 450 pontos, e OKR (A202) do ciclo primeiro trimestre de 2027 com objetivo de diagnóstico de erro brasileiro em linguagem simples vira o caminho padrão do agente, sem vazamento de segredo em nenhuma saída, três resultados-chave com partida verificável no estado atual, meta e evidência, nota de 0 a 1 ao fim do ciclo e nenhum número de cliente, demanda ou uso afirmado como fato. Com RICE e OKR, as 13 práticas ESP-01 ficam registradas neste produto. Vereditos existentes das demais disciplinas preservados sem alteração.

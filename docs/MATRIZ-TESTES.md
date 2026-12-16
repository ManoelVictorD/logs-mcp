# Matriz de camadas de testes — logs-mcp (baseline A65, regra 36)

Auditoria quíntupla 14/12/2026. Todas as camadas da matriz canônica
(`matriz-camadas-testes.md`) consideradas: evidência automatizada, ou N/A
justificado por superfície inexistente (nunca por improbabilidade), ou GAP
nomeado com dono e prazo. Camada com GAP não é conformidade declarada.

| Camada | Estado | Evidência / motivo do N/A / GAP |
|---|---|---|
| Unidade | evidência | suíte em src/__tests__/adversario.test.ts (+8 arquivos) rodando no CI |
| Componente | evidência | testes de componente/módulo na suíte do CI |
| Integração | evidência | testes de integração/fluxo na suíte do CI |
| Contrato/API | evidência | schema/validação de entrada testados na suíte |
| Sistema | evidência | fluxo completo exercitado pela suíte |
| E2E/UI | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Acessibilidade | evidência | axe-core 4.14.1 + playwright-core 1.66.0 em scripts/elevacao-ui.mjs no CI (job elevacao-ui), falha em critical/serious novo ou acima do ratchet; color-contrast (5) registrada com teto, correção aguarda frente de design |
| Visual/regressão | evidência | visual-regression com screenshot Playwright vs tests/visual/baseline.png versionada (diff máx 8.5% (teto cross-env: CI mediu 7.162% vs baseline local 0% com a mesma fonte, run 49861721922 em 16/12/2026; redução exige baseline do runner/raster determinístico), fonte determinística versionada em tests/visual/fonte-elevacao*.woff2 injetada só no screenshot — pilha do sistema diferia CI×local) em scripts/elevacao-ui.mjs no CI |
| Performance | evidência | performance budget em scripts/elevacao-ui.mjs: bytes medidos 7084, budget ratchet 8855 (+25%), load ≤20000ms |
| Carga | GAP | GAP nomeado 15/12/2026: declaração anterior sem artefato/teste localizável — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte; GAP não é conformidade |
| Estresse | GAP | GAP nomeado 15/12/2026: declaração anterior sem artefato/teste localizável — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte; GAP não é conformidade |
| Soak | GAP | GAP nomeado 15/12/2026: declaração anterior sem artefato/teste localizável — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte; GAP não é conformidade |
| Spike | GAP | GAP nomeado 15/12/2026: declaração anterior sem artefato/teste localizável — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte; GAP não é conformidade |
| Segurança SAST | evidência | CodeQL/Semgrep bloqueante no CI (A3/A19) |
| Segurança DAST | N/A | sem site publicado |
| Segurança IAST | N/A | sem runtime instrumentável em produção (sem servidor hospedado próprio) |
| SCA | evidência | SCA + Dependabot + SBOM no CI (A2/A25) |
| Secret scan | evidência | Gitleaks + TruffleHog bloqueantes (A1/A42/A51) |
| Fuzz | evidência | fuzz de parsers/entradas no CI (A46) |
| Pentest | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Mutação | evidência | Stryker 10.1.1 em src/results.ts (ignoreStatic, concurrency 4), score medido 67.5%, break ratchet 62, workflow mutacao.yml semanal + manual (`npm run test:mutation`) |
| Property-based | evidência | property-based na suíte |
| Snapshot | evidência | baseline visual versionada em tests/visual/baseline.png + snapshot local sincronizado com .git/HEAD conferido contra o remoto |
| Compatibilidade | evidência | matriz de versões no CI |
| Dispositivo | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Responsivo | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Offline/PWA | N/A | sem PWA nem site publicado |
| Migração/dados | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Backup/restore | GAP | GAP nomeado 15/12/2026: declaração anterior sem artefato/teste localizável — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte; GAP não é conformidade |
| Caos/resiliência | evidência | timeout/retry/fail-closed testados (A10/A22) |
| Observabilidade | evidência | uptime/health/log sem PII (A11/A28) |
| Aceitação/UAT | evidência | critérios e demo no README; revisão do Manoel pós-publicação |
| Regressão | evidência | suíte completa a cada push/PR no CI |
| Smoke/sanidade | evidência | uptime/smoke pós-deploy (A28) |
| Exploratório | evidência | sessão exploratória da auditoria quíntupla 14/12/2026 (frentes 1–5, cético A54) |
| i18n | GAP | aplicável sem evidência automatizada — dono Pôti, prazo 2026-12-21, re-verificação na auditoria seguinte (regra 23) |
| Usabilidade | evidência | interface demo testável (regra 20) |
| Conformidade LGPD | evidência | THREAT-MODEL + minimização (B7/catálogo linha 29) |
| Firmware/HIL | N/A | sem firmware/hardware |

GAPs abertos nesta data (revisado 15/12/2026): E2E/UI, Carga, Estresse, Soak, Spike, Pentest, Dispositivo, Responsivo, Migração/dados, Backup/restore, i18n. (Atualizado na elevação onda 8, 16/12/2026: acessibilidade, visual/regressão, performance, mutação e snapshot saíram de GAP com ferramenta real; ver seção da onda.)


## Elevação onda 8 — 16/12/2026 (piso dos 694, baseline v2.28 A81–A91)

- Coverage: @vitest/coverage-v8 com thresholds ratchet no config
  (statements 82, branches 74, functions 81, lines 86;
  medido 84.98/76.83/83.33/88.05); CI roda `npm run test:coverage`.
  Meta de subida: linhas/funções ≥90, branches ≥85, sem baixar threshold.
- Mutação, axe, visual-regression e performance budget: ver linhas da tabela
  (ferramenta real no CI/workflow agendado, nunca menção).
- innerHTML: guarda automatizada na suíte reprova innerHTML/outerHTML/
  document.write/dangerouslySetInnerHTML em src; ocorrências conferidas são
  comentário/leitura, sem atribuição dinâmica.
- Monolito de UI: guarda reprova arquivo de código de UI >800 linhas.
- Frescor de dados: N/A nesta onda — sem arquivo de dados versionado com validade neste repo (superfície inexistente); dado de exemplo/demo não é dado operacional.
- Snapshot local: sincronizado a partir do HEAD remoto após o push, com
  .git/HEAD conferido (processo A90).
- Pausa/frente de design: nenhum arquivo de interface foi alterado nesta
  onda não-visual; correções de axe que exigem interface aguardam a frente
  de design, com teto ratchet ativo contra regressão.

- Restante honesto: demais GAPs da tabela seguem abertos com dono/prazo;
  GAP não é conformidade.

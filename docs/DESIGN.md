# Design — logs-mcp

## Matriz de cobertura e estudo aplicado (A108, 2026-12-17)

Domínio: relatório de logs em papel quente/verde terminal/laranja de alerta, mono nos dados. Personalidade própria preservada e refinada nesta
passada — nada de template parametrizado só com cor trocada.

| Item | Contemplado antes | Inserido agora |
|---|---|---|
| Estados carregando/vazio/erro | parcial (ver histórico) | estados reais exercitados no navegador (qa-visual) + testes |
| QA visual 1440/768/390 | parcial | screenshot 3 viewports, overflow zero, baseline versionada |
| Axe + console-zero | parcial | axe critical/serious e console/pageerror reprovando no CI |
| Código limpo (A107) | lint/type existentes | pendência órfã e monolito tratados; higiene no CI |
| Testes antecipatórios (A109) | técnicas dispersas | metamórfico/golden/combinatorial nomeados na suíte |
| Especialistas (A110) | AUD-01–09 | vereditos ESP-01–21 em docs/ESPECIALISTAS.md |

Cadeia referência → decisão → evidência:
- Referência: awesome-design-systems (tokens/estados) → decisão: tokens CSS reais no gerador e no HTML, filtro de erros com carregando/vazio/erro → evidência: scripts/qa-visual.mjs.
- Referência: reduced-motion → decisão: console-zero no CI (era falha listada) → evidência: src/demo.ts tokens.
- Referência: WCAG AA → decisão: baseline 3 viewports → evidência: screenshots grupo 5.

## Arsenal 17/12 aplicado (29 referências, matriz A108)

Decisão por referência pertinente a este tipo de projeto; N/A só por superfície
inexistente nomeada. Watchlist sem licença (edge-ai-for-beginners, Qwen-SVG) não é
referência aprovada e não foi usada.

| Referência | Decisão neste repo | Evidência |
|---|---|---|
| mocasus/unprompted | arquétipo nomeado do domínio + filtro anti-slop: personalidade própria conferida na folha de contato do grupo, sem molde recolocado | screenshots 1440/768/390 olhados + comparação entre irmãos no relatório do grupo 5 |
| style-dictionary/style-dictionary + terrazzoapp/terrazzo | token como fonte única: custom properties CSS do repo são a fonte; sem etapa de build de token onde a UI é estática/pequena (custo sem ganho medido) | tokens no CSS servido + axe/contraste no qa-visual |
| ubuwaits/beautiful-web-type | tipografia com prova visual: hierarquia conferida em screenshot, não só declarada | screenshots olhados nos 3 viewports |
| fatihaydost/brand-identity-skill | identidade como sistema medido: paleta/tipo/motivo do domínio preservados e refinados, nunca paleta Armadaine | docs/DESIGN.md + folha de contato |
| darkroomengineering/satus | estudar estrutura imersiva, nunca copiar identidade | composição própria registrada neste DESIGN.md |
| frankxai/awesome-motion-design-agent-skills | motion só onde agrega, sempre com prefers-reduced-motion e QA visual | animações de estado com reduced-motion + qa-visual |
| workersio/breakscale | arquitetura por falha observável: erro explícito com recuperação, nunca falha silenciosa nem dado inventado | estado de erro exercitado no qa-visual |
| anchore/grype | N/A — superfície inexistente: sem container/artefato empacotado neste repo; SCA atual do CI mantido | inventário do repo (sem Dockerfile/artefato) |
| kyverno/kyverno | N/A — superfície inexistente: sem Kubernetes/IaC de cluster | inventário do repo |
| authelia/authelia | N/A — superfície inexistente: sem login/SSO nem vários serviços autenticados | inventário do repo |
| alchaincyf/huashu-motion | N/A neste repo — filme de lançamento é frente de vídeo, não código do projeto | escopo do repo |
| getzep/graphiti + HKUDS/LightRAG | não adotar memória/RAG: log é dado não confiável escapado, análise determinística por padrão nomeado | testes de padrão/proveniência |
| AminForou/mcp-gsc | N/A — superfície inexistente: sem site indexável com Search Console | inventário do repo |

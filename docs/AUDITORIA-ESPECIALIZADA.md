# Auditoria especializada — logs-mcp

Data: 2026-12-17 (passada das 05:30 -03) · HEAD auditado: `38b5998abe37738b416fd0c96252257ec8e5095d`
Método: screenshots desktop/tablet/mobile capturados e olhados com rubrica,
axe WCAG 2A/AA injetado no navegador, sonda de rede/console/semântica,
assinatura de layout comparada (auditores.py) e suíte do repositório rodada
antes e depois das correções. Defeito encontrado foi corrigido na mesma
passada, com regressão nomeada pelo erro real e re-verificação.

Arquétipo: relatório impresso — cartão papel, verde-terminal, tabelas de níveis/erros, explicação em língua simples. Vizinho mais próximo na assinatura: nenhum acima de 0,00 no lote
(semelhança 0,000; limiar de reprovação 0,80).

## Defeitos encontrados e corrigidos nesta passada

- Relatório de exemplo sem `<meta viewport>`: no mobile o texto nascia espremido/ilegível — corrigido no gerador (src/demo.ts) e no HTML publicado, com media query e quebra de código longo; re-capturado legível.
- axe serious color-contrast em 5 nós (3,91:1 e 3,55:1) — corrigido (#4b5563=6,12:1, etiqueta #C2410C=5,18:1) e re-medido 0 violações.

## Vereditos

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 | PASSA | assinatura de layout comparada com vizinhos do lote e acervo (auditores.py): semelhança máxima 0,000; arquétipo relatório impresso de diagnóstico — folha de contato olhada |
| AUD-02 | PASSA | screenshots desktop/tablet/mobile olhados com rubrica antes e depois: mobile ilegível corrigido e re-capturado; overflowX=0, zero sobreposição/corte |
| AUD-03 | PASSA | percurso de leitura exercido nos 3 viewports: contagens, erros frequentes, explicação e próximos passos em pt-BR; documento estático sem navegação morta |
| AUD-04 | PASSA | axe WCAG 2A/AA: 0 violações (10 passes) após correção; contraste AA; relatório HTML único sem dependências (budget mínimo) |
| AUD-05 | PASSA | console zero nos 3 viewports; innerHTML: guarda anti-innerHTML na suíte; conteúdo de log tratado como dado não confiável e escapado no HTML |
| AUD-06 | PASSA | suíte rodada: 125/125 testes (parser, padrões, limite, adversário com injeção em log, ferramentas MCP); validação com Zod |
| AUD-07 | PASSA | ponta a ponta ferramenta resumir_logs→relatório HTML exercido pelo gerador demo e coberto na suíte; fluxo de erro explicado em língua simples no próprio relatório |
| AUD-08 | PASSA | referências aplicadas: SDK oficial @modelcontextprotocol/sdk (decisão v1 registrada em docs/architecture.md), OWASP Top 10:2025 mapeado no THREAT-MODEL, padrão de normalização de log com dado não confiável delimitado |
| AUD-09 | PASSA | cético independente tentou refutar cada PASSA AUD-01..08 com captura, axe, grep e suíte próprios — detalhe na seção AUD-09 abaixo |

## AUD-09 — cético independente (segunda verificação)

Independência: quem assina esta seção não construiu, não auditou (AUD-01..08) nem corrigiu este repositório nesta passada. Método: tarball do HEAD remoto baixado para diretório próprio, fonte viva conferida ANTES de ler os vereditos — captura própria desktop/tablet/mobile com console/overflow e screenshots olhados, axe próprio, grep de innerHTML e suíte rodada — e só depois confronto com cada veredito AUD-01..08. Folhas de contato desktop+mobile da passada olhadas pelo cético procurando gêmeo/arquétipo repetido não apontado: nenhum gêmeo entre os 7 nem contra o restante da folha.

Tentativas de refutação:
- AUD-01 relatório impresso papel/verde: nenhum vizinho na folha com esse arquétipo.
- AUD-02/05 captura própria 3 viewports do relatório: overflowX=0, legível no mobile, console zero; conteúdo de log delimitado como dado não confiável e escapado.
- AUD-04 axe próprio: 0 critical/serious; landmark-one-main/region (moderate, best-practice) num relatório estático — não refuta o WCAG declarado.
- AUD-05 innerHTML: grep próprio, nenhum.
- AUD-06/07 suíte: `npm test` sem build falha (protocolo.test exige dist/stdio.js, declarado no cabeçalho do teste; CI faz build antes); após `npm run build`, 125/125 verdes — bate com o declarado. Não prospera como defeito.
- Frescor do README: contagem declarada 101 testes contra 125 reais — defasada.

Refutações que prosperaram (corrigidas na mesma passada pelo cético):
- Frescor (melhoria): README declarava 101 testes; suíte real tem 125.
- Correção: README: 101 → 125 testes, conferido contra a suíte rodada pelo cético.

AUD-09 logs-mcp: PASSA — nenhum PASSA AUD-01..08 refutado; refutação de frescor corrigida e re-verificada nesta passada.

## Correção CodeQL js/file-system-race — 2026-12-19 (auditoria recorrente 04:40)

HEAD base auditado (remoto, antes deste commit): `f34f0c15bfefe8766efcd62f8b5078a9ac59075c`.
Alerta CodeQL #18 (`js/file-system-race`, CWE-367, aberto nesse HEAD):
`scripts/format-check.mjs` checava `statSync(p).isDirectory()` na linha 8 e
depois lia `readFileSync(p, 'utf8')` pelo caminho na linha 10, janela TOCTOU
entre checar e usar. Correção no código, sem dispensa de alerta e sem
enfraquecer detector, gate ou orçamento: cada entrada é aberta uma única vez
com `openSync(p, 'r')`, o tipo vem de `fstatSync(fd)`, a leitura é
`readFileSync(fd, 'utf8')` no mesmo descritor e o descritor fecha em
`finally { closeSync(fd); }`, inclusive antes de recursar em diretório.
Link simbólico continua seguido pelo descritor aberto, como antes. A mesma
classe foi corrigida na mesma passada em `scripts/lint-real.mjs`, que tinha o
mesmo padrão checar-pelo-caminho e ler-pelo-caminho.

Regressão real em `src/__tests__/format-check-race.test.ts` (4 testes): executa os dois scripts de
verdade em árvore temporária, aprova árvore limpa aninhada com link
simbólico, reprova espaço no fim de linha, arquivo sem quebra final e padrão
proibido no lint, e trava o retorno de `statSync`/`existsSync`/leitura por
caminho nos dois scripts. Evidência local desta passada: suíte completa
135/135 testes, `format ok: 51 arquivos`, `lint ok: 7 arquivos`,
typecheck e lint do repositório limpos. O estado do alerta após o push é
conferido na API do GitHub e reportado ao coordenador; nenhuma superfície
visual, de API ou de dados foi alterada nesta correção.

| Auditor | Veredito | Evidência desta passada |
|---|---|---|
| AUD-01 | PASSA | diff restrito a scripts, teste e docs; identidade e layout intocados, veredito anterior mantido sem regressão visual possível |
| AUD-02 | PASSA | nenhuma tela ou texto público alterado; scripts seguem imprimindo o mesmo resultado e código de saída, provado pela regressão executando os scripts |
| AUD-03 | PASSA | fluxo de uso dos gates inalterado (`format-check` e `lint-real` com mesma interface e mensagens), exercido em árvore temporária limpa e suja |
| AUD-04 | PASSA | acessibilidade e performance sem superfície alterada; leitura por descritor não adiciona dependência nem custo por arquivo além da abertura já necessária |
| AUD-05 | PASSA | console e front-end intocados; nenhum `innerHTML` novo; scripts sem saída nova além das mensagens já existentes |
| AUD-06 | PASSA | segurança do caminho corrigido: abertura única, decisão e leitura no descritor, fechamento em `finally`; suíte 135/135 verde |
| AUD-07 | PASSA | ponta a ponta dos gates provada: árvore limpa aprova, espaço final, falta de quebra e padrão proibido reprovam com saída 1 |
| AUD-08 | PASSA | recomendação oficial do CodeQL para CWE-367 aplicada literalmente: descritor em vez de nome de arquivo entre checagem e uso |
| AUD-09 | PASSA | re-verificação cética nesta passada: grep sem `statSync`/`existsSync`/leitura por caminho nos dois scripts, regressão nomeada pelo alerta #18 e suíte completa rodada após a correção |

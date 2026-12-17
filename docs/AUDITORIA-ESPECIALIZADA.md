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
| AUD-09 | NÃO PASSA — aguardando cético independente | segunda verificação por agente diferente do construtor ainda não executada nesta passada; quem corrigiu não se autoaprova |

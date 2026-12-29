# SLO e recuperação — logs-mcp

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Encerramento gracioso, registro de 2026-12-28, ESP-10

No transporte HTTP, SIGTERM e SIGINT param de aceitar requisição nova, fecham as conexões ociosas, deixam a leitura de log em andamento responder e encerram com código zero. Conexão travada além de 8 segundos é fechada à força e o processo sai com código um.

Números próprios: corpo máximo de 1 MB, timeout de 30 segundos por requisição e varredura de arquivo com teto próprio, então 8 segundos de drenagem cobrem a resposta em curso sem prender o orquestrador. Gatilho de revisão: se a leitura passar a seguir arquivo em tempo real, o encerramento ganha fechamento explícito dos seguidores antes de sair.

## Quando chamar uma pessoa (ESP-20, 2026-12-29)

O chamado que não espera é qualquer resposta que devolva trecho de
log sem a redação de segredo e de dado pessoal, ou que leia arquivo
fora dos diretórios permitidos em LOGS_MCP_DIRS. Urgência: segredo
que sai numa resposta de ferramenta pode ser copiado na hora e não
volta. Ação possível: fechar a leitura, corrigir a redação ou a
lista de diretórios, republicar e trocar o segredo exposto. Impacto
visível: o vazamento aparece no texto entregue ao agente. Resumo
impreciso sem vazamento, e arquivo grande recusado pelo teto, são
assunto de fila normal.

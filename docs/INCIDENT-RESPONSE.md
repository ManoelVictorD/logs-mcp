# Resposta a Incidente — logs-mcp

> Plano curto (baseline A26): o que fazer quando uma vulnerabilidade
> ou incidente for encontrado neste projeto.

## 1. Quem age

- **Responsável:** Manoel Victor Duarte (mantenedor, e-mail
  victorduarterabelo@gmail.com).
- **Repórter:** quem encontrou o problema (ver SECURITY.md — o
  reporte é por e-mail, nunca em issue pública).

## 2. Como conter

| Cenário | Contenção imediata |
| ------- | ------------------ |
| Segredo vazou na saída de uma tool | Corrigir o padrão de redação, publicar patch, avisar quem usa o servidor para **revogar/rotacionar** o segredo (segredo vazado = comprometido — apagar do log não basta) |
| Traversal burlado (leitura fora da allowlist) | Corrigir a resolução de caminho, publicar patch, orientar a parar o servidor até atualizar |
| Dependência vulnerável (HIGH/CRITICAL) | Atualizar a dependência (Dependabot) ou registrar exceção com prazo; o CI bloqueia o merge até resolver |
| Transporte HTTP exposto na internet sem auth | Desligar o HTTP (`HOST` de volta para `127.0.0.1`), publicar aviso, priorizar a implementação de OAuth 2.1 |

## 3. Prazos

- **Crítico (vazamento de segredo, traversal):** correção em até
  **24 h** após a confirmação.
- **Alto (dependência HIGH/CRITICAL):** correção na próxima janela
  de trabalho, no máximo **7 dias**.
- **Outros:** próximo ciclo, com prazo registrado na issue.

## 4. Como comunicar

- Usuários afetados: aviso no README (seção de segurança) e na
  release de correção, com o que fazer (ex.: rotacionar segredo).
- O repórter recebe retorno em até 5 dias úteis (ver SECURITY.md).
- Sem dado sensível na comunicação pública: nunca reproduzir o
  segredo ou o trecho de log que vazou.

## 5. Como registrar (post-mortem)

Toda correção de incidente ganha uma entrada no CHANGELOG.md e, se
mudar a superfície de ataque, uma revisão do THREAT-MODEL.md com:

- o que aconteceu, o vetor, o impacto;
- o controle que falhou e o que mudou;
- o teste (adversário ou de regressão) que passa a cobrir o vetor.

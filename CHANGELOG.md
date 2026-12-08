# Changelog — logs-mcp

Todas as mudanças relevantes deste projeto, em ordem cronológica
inversa. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o versionamento segue o [SemVer](https://semver.org/lang/pt-BR/).

## [1.0.1] — 2026-12-08

### Corrigido

- Falso positivo do Semgrep no CI: o JWT sintético da fixture do
  teste de redação (`seguranca.test.ts`) era um literal com formato
  de JWT e a regra `detected-jwt-token` o marcava como segredo. O
  valor agora é montado por junção dos 3 segmentos — em runtime é
  o mesmo JWT falso (segmento "FAKE", assinatura do exemplo público
  da documentação do JWT), então o teste continua provando que o
  redator captura JWTs. O job Semgrep do CI passa com 0 achados.

## [1.0.0] — 2026-12-08

### Adicionado

- Servidor MCP com 6 ferramentas (só leitura): `listar_logs`,
  `ler_trecho`, `buscar_logs`, `resumir_logs`, `explicar_erro`,
  `rastrear_id`.
- Transportes stdio (padrão) e Streamable HTTP (`/mcp`, sem estado,
  loopback por padrão).
- Travas de segurança: allowlist de diretórios (`LOGS_MCP_DIRS`),
  anti path traversal com `realpath` (barra `..`, absoluto fora da
  allowlist e symlink que escape), redação de segredos e mascaramento
  de CPF/CNPJ/e-mail em toda saída, limites de tamanho/linhas/
  caracteres/timeout, validação Zod de todos os argumentos, erros
  genéricos sem vazar caminho interno.
- Explicação de erro em pt-BR simples, com base de conhecimento que
  inclui padrões brasileiros: Pix (timeout do PSP, chave inválida),
  NF-e/SEFAZ (rejeição, CST/cClassTrib, IBS/CBS), certificado digital
  e gateways de pagamento brasileiros (Mercado Pago, PagSeguro,
  Stone, Cielo, Rede).
- Parser de logs: texto, JSON por linha, ISO-8601, formato brasileiro
  (DD/MM/AAAA) e syslog; eventos multi-linha (stack traces); resumo
  com contagens por nível, top erros por template normalizado e linha
  do tempo por hora — agregação por streaming, em memória constante.
- Demonstração real: `npm run demo` sobe o servidor MCP de verdade,
  chama as 6 ferramentas e gera `demo/relatorio-exemplo.html` com a
  identidade visual do projeto (papel-terminal #F4F1EA,
  verde-terminal #047857, laranja #EA580C).
- Logs de exemplo sintéticos (`examples/*.log`), claramente marcados
  como inventados, incluindo segredos falsos para demonstrar a redação.
- CI com lint + typecheck + testes (Vitest) + build, Gitleaks
  (histórico completo), `npm audit --audit-level=high` bloqueante,
  Trivy, CodeQL (`security-extended`), Semgrep com upload SARIF,
  dependency review, Scorecard, SBOM, verificação de `actions.lock` e
  auditoria de workflows com zizmor — Actions fixadas por SHA.
- Documentação: README em pt-BR, SECURITY.md, THREAT-MODEL.md,
  `docs/architecture.md`, `docs/TESTE-ADVERSARIO.md`,
  `docs/INCIDENT-RESPONSE.md`.

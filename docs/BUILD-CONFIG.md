# Configuração aprovada de construção: logs-mcp

Registro de 2026-12-28, prática PW.6 do NIST SSDF, para o servidor MCP em TypeScript que lê, resume e explica logs com redação de segredo.

## Configuração aprovada

- Node maior ou igual a 24.24.0, TypeScript estrito, dependências travadas no package-lock.json e SDK MCP com zod como únicas dependências de execução.
- Vitest com cobertura sobre src e pisos de 82 por cento de instruções, 74 de ramificações, 81 de funções e 86 de linhas; stdio, http-server e demo ficam fora por serem pontos de entrada.
- ESLint sobre src, Stryker em workflow de mutação e fuzz do parser e da redação com configuração Vitest separada.
- CI com Gitleaks, Trivy, Semgrep, CodeQL, npm audit, Socket, Zizmor, SBOM e Scorecard; Actions fixadas por SHA completo e lockfile de workflows conferido.
- Exemplos de log em examples são sintéticos e passam pela mesma redação nos testes; construção não lê log real nem embute caminho de máquina.
- Artefato aprovado é o pacote Node com transporte stdio e HTTP local, sem imagem de contêiner.

## Achados triados nesta passada

- Achado: http-server.ts fora da cobertura deixaria a drenagem de conexões sem prova. Correção nesta passada: módulo próprio de encerramento com teste unitário.
- Achado: o transporte HTTP não tem autenticação na versão atual. Decisão: continua restrito a loopback, e exposição em rede segue fora da configuração aprovada.
- Achado: nenhuma dependência foi trocada; atualizar o SDK MCP exige rodar o teste de protocolo e o de redação antes do merge.

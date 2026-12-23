# Runbook de operação: logs-mcp

Procedimento derivado do README, dos workflows em `.github/workflows/`
e de `docs/SLO.md` e `docs/ROLLBACK.md` deste repositório. Nada aqui
foi inventado: sem endpoint, contato ou etapa que o repositório não
tenha. O canário de segurança do repositório nunca é acessado nem
citado por endereço neste roteiro.

## Escopo

Servidor MCP em TypeScript que lê, resume e explica logs em pt-BR
para agentes de IA, com 6 ferramentas, somente leitura, allowlist de
caminhos, anti path traversal e redação de segredos em toda saída.
O relatório de exemplo em `demo/` usa logs sintéticos de `examples/`.

## Subida local

```bash
npm ci
npm run build
npm run demo
npm start
npm run start:http
```

`npm run demo` sobe o servidor MCP de verdade e mostra as 6
ferramentas respondendo. `start:http` escuta em 127.0.0.1:3000/mcp,
como mostra o README. Não há workflow de Pages neste repositório.

## Publicação

Push na branch principal dispara `ci.yml`, `canary-trava.yml`,
`fuzz.yml`, `mutacao.yml`, `pre-commit.yml`, `scorecard.yml`,
`secret-scan.yml` e `socket.yml`. O workflow `release.yml` cuida das
releases. Quem opera sobe o servidor na própria máquina ou rede.

## Saúde e verificação

O `docs/SLO.md` pede demonstração e serviço disponíveis e íntegros,
com orçamento de erro mensal de 1% das verificações de uptime quando
há uptime. Confira o servidor respondendo às ferramentas no
`npm run demo`, a allowlist recusando caminho fora dela e nenhuma
saída com segredo sem redação.

## Incidente

- Segredo aparecendo em saída: pare o servidor, preserve o exemplo
  sintético que reproduz e corrija a redação com teste antes de
  voltar. Nunca cole log real em issue.
- Ferramenta lendo fora da allowlist: trate como incidente de
  segurança, siga `SECURITY.md` e prove a recusa por teste.
- Registre o observado, o commit em produção e o horário antes de
  corrigir. Correção entra pelo fluxo normal, com CI verde, nunca por
  edição direta no artefato publicado.
- Vulnerabilidade ou segredo exposto nunca vai para issue pública:
  siga o canal privado de `SECURITY.md`.
- Roteiro geral em `docs/INCIDENT-RESPONSE.md`.

## Rollback

- Identifique a última release ou tag boa em GitHub Releases.
- Restaure o artefato dela, imagem ou binário da release, sem tocar
  os logs do usuário.
- Verifique depois: demo respondendo, console limpo e suíte verde
  no commit restaurado.
- Registre causa e correção no `CHANGELOG.md` antes de nova release.
- Exercite este roteiro a cada release maior, como pede
  `docs/ROLLBACK.md`.

## Contatos e papéis

- Mantenedor: conta `ManoelVictorD` no GitHub, dona do repositório.
- Dúvida de uso e bug: templates de issue do repositório, sem dado
  pessoal nem segredo, conforme `SUPPORT.md`.
- Segurança: somente o relato privado descrito em `SECURITY.md`.
- Não há plantão, telefone nem e-mail de suporte publicados neste
  repositório; não prometa prazo fora de `SUPPORT.md` e `docs/SLO.md`.

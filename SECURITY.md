# Política de Segurança — logs-mcp

## Reportar uma vulnerabilidade

Encontrou um problema de segurança? **Não abra uma issue pública.**

Reporte por e-mail para **victorduarterabelo@gmail.com** com o assunto
`[logs-mcp] vulnerabilidade: <resumo>`, incluindo:

- o que acontece e como reproduzir (passos mínimos);
- o impacto que você avalia (o que um atacante consegue);
- a versão afetada (`logs-mcp --version` ou o commit).

Prazo de resposta: **até 5 dias úteis** para o primeiro retorno e
**até 30 dias** para a correção ou um plano de correção, conforme a
gravidade. A correção sai como release com crédito ao repórter (se ele
quiser).

## O que o logs-mcp faz com os seus dados

- O servidor **só lê** arquivos de log dentro dos diretórios que VOCÊ
  configurou (`LOGS_MCP_DIRS`). Ele nunca escreve, apaga ou trunca
  nenhum arquivo, nunca executa código e nunca envia dado para lugar
  nenhum — todo o processamento é local.
- Todo trecho de log devolvido passa por **redação de segredos**
  (tokens, senhas, chaves, JWT, chaves de API) e **mascaramento de
  dados pessoais** (CPF, CNPJ, e-mail) antes de sair do servidor.
- Os logs do próprio servidor registram **só o nome da tool e o
  status** (`ok`/`erro`) — nunca argumentos, nunca trechos de log.
- O transporte HTTP (opcional) escuta em `127.0.0.1` por padrão e a v1
  **não tem autenticação**: use-o só em rede local/confiável e nunca o
  exponha na internet.

## Superfície de ataque e controles

Ver `THREAT-MODEL.md` (modelo de ameaças completo, com as travas de
segurança e as exceções registradas).

## Versões suportadas

| Versão | Suporte |
| ------ | ------- |
| 1.0.x  | Suportada — recebe correções de segurança |
| < 1.0  | Não existe (a 1.0.0 é a primeira) |

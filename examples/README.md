# Exemplos — logs-mcp

Logs de exemplo **sintéticos** (em `examples/*.log`) e configuração
para os principais clientes MCP.

> **Atenção:** todos os eventos, nomes, CPFs, e-mails, IDs e segredos
> nos arquivos de exemplo são **inventados** (marcados como
> `FAKE`/`EXEMPLO`). Nenhum dado real, nenhum sistema real, nenhuma
> credencial válida. Eles existem para demonstrar o servidor e testar
> a redação de segredos: a saída das tools nunca deve conter os
> valores marcados.

## Logs de exemplo

| Arquivo | O que simula |
| ------- | ------------ |
| `app.log` | API Node.js: ECONNREFUSED no banco, timeout no frete, EADDRINUSE, JSONL |
| `pagamento.log` | Checkout Pix: timeout do PSP, cartão recusado, chave Pix inválida, segredos falsos (para testar a redação) |
| `infra.log` | Infraestrutura: rejeição de NF-e na SEFAZ, certificado digital, heap out of memory, syslog |

## Rodar a demonstração

```bash
npm run demo
```

A demo sobe o servidor MCP real (stdio), chama as 6 ferramentas e
gera `demo/relatorio-exemplo.html`.

## Configuração nos clientes MCP

O servidor lê **só** os diretórios de `LOGS_MCP_DIRS` (padrão:
`./logs` no diretório de trabalho). Aponte para a pasta de logs da
sua aplicação — nunca para `/` ou para a pasta pessoal inteira.

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "logs-mcp": {
      "command": "node",
      "args": ["/caminho/para/logs-mcp/dist/stdio.js"],
      "env": { "LOGS_MCP_DIRS": "/var/log/minha-aplicacao" }
    }
  }
}
```

### Claude Code

```bash
claude mcp add logs-mcp \
  -e LOGS_MCP_DIRS=/var/log/minha-aplicacao \
  -- node /caminho/para/logs-mcp/dist/stdio.js
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "logs-mcp": {
      "command": "node",
      "args": ["/caminho/para/logs-mcp/dist/stdio.js"],
      "env": { "LOGS_MCP_DIRS": "/var/log/minha-aplicacao" }
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "logs-mcp": {
      "type": "stdio",
      "command": "node",
      "args": ["/caminho/para/logs-mcp/dist/stdio.js"],
      "env": { "LOGS_MCP_DIRS": "/var/log/minha-aplicacao" }
    }
  }
}
```

### Transporte HTTP (rede local/confiável)

```bash
npm run start:http   # escuta em 127.0.0.1:3000/mcp
```

Configure o cliente para o endpoint `http://127.0.0.1:3000/mcp`
(Streamable HTTP). Não exponha essa porta na internet: a v1 não tem
autenticação (ver `docs/architecture.md`).

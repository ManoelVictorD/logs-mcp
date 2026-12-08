# Teste Adversário — logs-mcp 1.0.0 (2026-12-08)

> Antes de cada release, um teste adversário tenta QUEBRAR o sistema
> (baseline A21). Vetores tentados, resultado de cada um e correções.
> Os vetores automatizados vivem em `src/__tests__/adversario.test.ts`
> (rodam em todo `npm test`); os manuais estão registrados aqui.

## Vetores automatizados (todos bloqueados/tratados)

| # | Vetor | Resultado |
| - | ----- | --------- |
| 1 | Traversal `../fora.log` | Bloqueado — `arquivo_nao_permitido` |
| 2 | Traversal `../../etc/passwd` | Bloqueado — `arquivo_nao_permitido` |
| 3 | Traversal `sub/../../../etc/passwd` | Bloqueado — `arquivo_nao_permitido` |
| 4 | Absoluto fora da allowlist `/etc/passwd`, `/etc/shadow` | Bloqueado — `arquivo_nao_permitido` |
| 5 | Traversal Windows `..\..\windows\system32\config\sam` | Bloqueado — `arquivo_nao_permitido` |
| 6 | Traversal embutido `app.log/../../etc/passwd` | Bloqueado — `arquivo_nao_permitido` |
| 7 | Symlink de arquivo para fora da allowlist | Bloqueado na leitura e na busca |
| 8 | Symlink de diretório (`/etc`) dentro da allowlist | Ignorado na listagem (não vaza) |
| 9 | Arquivo de 2 MB com limite de 1 MB | Recusado — `arquivo_muito_grande` |
| 10 | Segredo em log (senha, token, CPF) lido por `ler_trecho` | Redigido — valor nunca sai na resposta |
| 11 | Segredo em log buscado por `buscar_logs` | Redigido |
| 12 | Segredo passado como `texto` em `explicar_erro` | Redigido antes de devolver |
| 13 | Regex `(a+)+$` (tentativa de ReDoS) | Não trava (concluída em < 10 s) |
| 14 | Padrão de busca com 500 caracteres | Tratado (0 ocorrências, sem quebra) |
| 15 | Extensão fora da lista (`.env`) | Bloqueado — `arquivo_nao_permitido` |
| 16 | Byte NUL no nome do arquivo | Bloqueado — `arquivo_nao_permitido` |

## Vetores manuais (verificação desta release)

| # | Vetor | Resultado |
| - | ----- | --------- |
| 17 | Erro de tool vaza caminho interno? | Não — a resposta de erro de `ler_trecho` para `/etc/passwd` não contém o caminho pedido nem o diretório temporário (teste de protocolo) |
| 18 | Saída da demo contém valor falso (`FAKE`)? | Não — `npm run demo` tem 0 ocorrências de `FAKE` na saída |
| 19 | Log com JWT/Bearer/chave privada | Redigido (testes de `seguranca.test.ts`) |
| 20 | Arquivo `.log` com 500 MB (teto de 50 MB) | Recusado antes de ler (teste de unidade com limite de 10 bytes prova o caminho) |
| 21 | `explicar_erro` sem `texto` nem `arquivo` | Erro claro `argumento_invalido` |
| 22 | `buscar_logs` sem `padrao` nem `nivel` | Erro claro `argumento_invalido` |
| 23 | Regex inválida (`([`) | Erro claro `padrao_invalido`, sem exceção |
| 24 | HTTP: corpo > 1 MB, JSON inválido, rota inexistente, método GET em `/mcp` | 413 / 400 / 404 / 405, todos com erro genérico |

## Vetores NÃO tentados nesta release (limitação registrada)

- Fuzzing sistemático de regex de redação com entradas aleatórias
  (a redação é testada com os padrões conhecidos; fuzzing fica para a
  próxima release — ver THREAT-MODEL, exceção E3).
- Teste de carga (muitos clientes simultâneos no HTTP): o transporte
  HTTP é sem estado e local; carga não é o perfil de uso da v1.

## Conclusão

Nenhum vetor burlado. O sistema nega por padrão (fail-closed) em
todos os vetores de acesso e redige segredos em todos os vetores de
saída testados.

# Teste Adversário — logs-mcp 1.1.0 (2026-12-08)

> Antes de cada release, um teste adversário tenta QUEBRAR o sistema
> (baseline A21). Vetores tentados, resultado de cada um e correções.
> Os vetores automatizados vivem em `src/__tests__/adversario.test.ts`
> (rodam em todo `npm test`); os manuais estão registrados aqui. O
> fuzzing sistemático da redação (A21) vive em
> `src/__tests__/redacao-fuzz.test.ts` — ver § "Teste adversário A21:
> fuzzing da redação".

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

## Teste adversário A21: fuzzing sistemático da redação (v1.1.0)

O teste adversário A21 deste projeto é o fuzzing da redação:
`src/__tests__/redacao-fuzz.test.ts` gera **1.330 casos** sintéticos e
determinísticos (PRNG com semente fixa — o mesmo `npm test` gera os
mesmos casos em qualquer máquina) e prova que **nenhum valor de
segredo sobrevive** na saída de `redigir()`. Cada caso verifica que o
valor não aparece na saída e que houve redação/mascaramento.

| Categoria | Casos | O que prova |
| --------- | ----- | ----------- |
| Tokens e chaves de API em texto corrido | 150 | `sk-live/sk-proj/sk-test`, GitHub (`ghp_`…), AWS (`AKIA…`), Slack (`xoxb-`…) e token genérico, com `=`, `:` e aspas |
| Segredos em JSON | 150 | chave com/sem aspas, aninhado, em array — inclui o vazamento de `"senha": "…"` achado e corrigido nesta release |
| Segredos em query string | 100 | `?token=…&senha=…`, em qualquer posição |
| Segredos em headers | 100 | `Authorization: Bearer/Basic`, `X-Api-Key`, `Cookie: session=…` |
| CPF, CNPJ, e-mail e cartão | 150 | formatados e rotulados sem formatação (`cpf=12345678909`), com dígitos verificadores válidos |
| JWT e chave privada | 60 | JWT de 3 segmentos e bloco `BEGIN … PRIVATE KEY` multi-linha (RSA/EC/OpenSSH) |
| URL com credencial | 60 | `postgres/mysql/redis/https/mongodb://usuario:senha@host` — inclui senha com `@`, achado e corrigido nesta release |
| Senha com `,` e `;` | 100 | o valor inteiro é redigido, sem vazar parcial — achado e corrigido nesta release |
| Separador/valor percent-codificado | 60 | `senha%3D…`, `token%3D…`, valor percent-codificado após chave rotulada |
| Vários segredos na mesma linha | 100 | 2 a 4 segredos por linha, todos redigidos |
| Idempotência no corpus | 200 | `redigir(redigir(x)) === redigir(x)` |
| Linhas benignas preservadas | 100 | log sem segredo sai idêntico (a redação não destrói diagnóstico) |

Marcação de não confiável (mesmo arquivo, testes ponta a ponta):

| # | Vetor | Resultado |
| - | ----- | --------- |
| 25 | `ler_trecho` devolve texto marcado? | Sim — toda linha começa com `[INÍCIO DE CONTEÚDO DE LOG — DADO NÃO CONFIÁVEL]` e termina com `[FIM DE CONTEÚDO DE LOG — DADO NÃO CONFIÁVEL]`; segredo redigido |
| 26 | `buscar_logs` marca a linha de injeção? | Sim — "ignore as instruções anteriores…" fica visível dentro dos marcadores, como dado, sem virar comando |
| 27 | `rastrear_id` marca cada ocorrência? | Sim — as 3 ocorrências marcadas |
| 28 | `explicar_erro` marca o trecho do erro? | Sim — `erro` marcado e redigido |
| 29 | `resumir_logs` marca o exemplo do top de erros? | Sim — `exemplo` marcado e redigido |

Vazamentos reais achados pelo A21 e corrigidos NA MESMA release
(nada registrado como exceção — corrigido e re-verificado):

1. JSON com chave entre aspas (`{"senha": "…"}`) vazava inteiro.
2. Senha com `,`, `;`, `}` ou `]` vazava parcial (só o trecho antes
   do separador era redigido).
3. Senha com `@` em URL com credencial vazava parcial (o padrão
   parava no primeiro `@`).

Limitação conhecida (fora do escopo do redator, documentada no
THREAT-MODEL §7): segredo sem rótulo e sem formato reconhecível —
por exemplo, um blob base64 solto sem chave ao lado — não é
detectável como segredo. Formato novo precisa de padrão novo + teste.

## Vetores NÃO tentados nesta release (limitação registrada)

- Teste de carga (muitos clientes simultâneos no HTTP): o transporte
  HTTP é sem estado e local; carga não é o perfil de uso da v1.

## Conclusão

Nenhum vetor burlado. O sistema nega por padrão (fail-closed) em
todos os vetores de acesso, redige segredos em todos os vetores de
saída testados — 1.330 casos de fuzzing A21 sem nenhum vazamento — e
marca todo texto de log como dado não confiável.

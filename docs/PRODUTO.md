# Produto — logs-mcp

Servidor MCP que lê, resume e explica logs — diagnóstico de erro para agentes de IA, em pt-BR.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## ESP-01 Produto: práticas de 19 a 25/12/2026 (passada de 25/12/2026)

Registro de produto sem número inventado: hipótese aparece como hipótese, sem amostra, usuário ou métrica afirmada. Medição é local quando existir, sem telemetria de terceiros.

### Feature toggles com ciclo de vida

Fonte: Hodgson e Fowler, Feature Toggles. Todo toggle admitido tem tipo, dono, prazo ou condição de remoção e teste nos dois estados; experimento só liga com hipótese e métrica de guarda registradas antes.

| Toggle | Tipo | Dono | Remoção | Teste nos dois estados |
|---|---|---|---|---|
| transporte HTTP opcional | permissão | mantenedor | remover se o uso ficar só em stdio por decisão registrada | ligado só em rede confiável e desligado por padrão, teste nos dois estados |
| limites LOGS_MCP_MAX_* | ops | mantenedor | sem remoção, é teto de segurança revisado a cada mudança de limite | valor baixo e valor padrão testados |

### Árvore de oportunidade e solução (OST)

North Star (definição registrada, sem telemetria afirmada): diagnósticos de erro concluídos a partir de log resumido e redigido, sem o agente precisar ler o arquivo bruto inteiro. Definição registrada sem telemetria coletada hoje; medição local, sem inventar dado.

Oportunidades a partir da dor real:
- log bruto estoura o contexto do agente e esconde a causa raiz
- segredo vazado no log pode ser copiado para a conversa do agente
- instrução escondida no log pode ser lida como ordem pelo modelo
- caminho fora do diretório permitido expõe arquivo que não é log

Soluções comparadas:

| Solução | Decisão | Motivo |
|---|---|---|
| seis ferramentas somente leitura com allowlist, redação e marca de dado não confiável | adotada | ataca contexto, segredo e injeção na mesma leitura |
| entregar o arquivo bruto ao agente | descartada | estoura contexto e vaza segredo sem filtro |
| resumo por modelo externo com envio do log | descartada | log sairia da máquina do dono |
| escrita e truncamento de log pelo agente | descartada | diagnóstico não exige escrita e amplia o dano |

Hipótese e teste de suposição com limiar antes de construir: resumo com trechos redigidos e limites declarados faz o agente apontar a causa sem pedir o arquivo inteiro. Teste: cenário de erro plantado em log de exemplo; limiar hipotético de citar a linha causal sem segredo no retorno. Sem amostra coletada.

### Kano (hipótese, sem amostra)

Classificação hipotética nas classes obrigatória, desempenho, atrativa, indiferente e reversa, sem questionário aplicado e sem coeficiente inventado. Regra de decisão: obrigatória incompleta reprova lançamento; indiferente e reversa só permanecem ou são recusadas com a justificativa registrada.

| Funcionalidade | Classe Kano | Justificativa |
|---|---|---|
| somente leitura, nenhuma ferramenta escreve ou trunca | obrigatória | diagnóstico seguro é a promessa central |
| allowlist LOGS_MCP_DIRS com anti path traversal | obrigatória | fora da lista nada é legível |
| redação de segredos em todo trecho devolvido | desempenho | quanto mais completa a redação, maior a confiança |
| limites de arquivo, linhas e caracteres configuráveis | desempenho | ajuste fino reduz ruído sem perder causa |
| log marcado como dado não confiável em todo retorno | atrativa | protege contra instrução escondida sem o dono pedir |
| erro genérico sem caminho interno | atrativa | não entrega mapa da máquina em mensagem de erro |
| exportação do resumo em arquivo | indiferente | guardar ajuda pouco; mantida só se custo baixo |
| tema visual do relatório HTML | indiferente | não decide diagnóstico; justificativa registrada |
| execução de comando sugerido pelo log | reversa | transformaria dado em ordem; recusada |
| leitura de qualquer caminho do disco | reversa | anula a allowlist; recusada |

### CD3: custo de atraso dividido pela duração

Custo de atraso por semana em ordem de grandeza declarada como estimativa de produto, unidade relativa de 1 a 10, sem dado financeiro medido. Duração até resultado utilizável em semanas. Fila ordenada da maior para a menor razão; dependência obrigatória e item de data fixa não são substituídos pela razão.

| Item candidato | Custo de atraso por semana (estimativa) | Duração até utilizável (semanas) | CD3 |
|---|---:|---:|---:|
| guia de allowlist por sistema operacional com exemplo conferido | 9 | 1 | 9,00 |
| detecção de formato de log comum com leitura guiada | 8 | 2 | 4,00 |
| comparação de dois trechos do mesmo erro entre reinícios | 6 | 2 | 3,00 |
| resumo por janela de tempo escolhida pelo dono | 6 | 3 | 2,00 |
| exportação redigida para anexar em chamado | 4 | 2 | 2,00 |

### Pré-mortem

Premissa: daqui a um ano o produto fracassou de forma espetacular e pública. Causas plausíveis específicas, cada uma convertida em mitigação, sinal de alerta precoce ou decisão registrada, com dono:

- Causa: agente obedece instrução plantada no log apesar da marca de dado não confiável. Resposta: mitigação: marca em todo retorno e teste de injeção no CI; dono: mantenedor.
- Causa: segredo em formato novo escapa da redação e vai para a conversa. Resposta: sinal precoce: caso de teste por formato conhecido; decisão: padrão novo entra com teste na mesma passada; dono: mantenedor.
- Causa: allowlist mal configurada expõe diretório sensível. Resposta: mitigação: exemplo mínimo no guia e erro genérico; dono: mantenedor.
- Causa: resumo corta justamente a linha da causa e o diagnóstico erra. Resposta: sinal precoce: limite declarado no retorno; decisão: leitura por trecho continua disponível; dono: mantenedor.
- Causa: transporte HTTP é exposto além da rede confiável. Resposta: mitigação: aviso de rede local e limites; dono: mantenedor.

### Mapeamento de suposições

Cada crença classificada em desejabilidade, viabilidade ou factibilidade e posicionada por importância e evidência observável. O quadrante importante e sem evidência é testado primeiro; opinião sem observação conta como ausência de evidência.

| Suposição | Tipo | Importância | Evidência | Teste do quadrante importante sem evidência | Decisão registrada |
|---|---|---|---|---|---|
| quem depura com agente quer resumo redigido em vez do arquivo bruto | desejabilidade | alta | baixa | tarefa de diagnóstico com log de exemplo e observação do caminho escolhido | perseverar se a causa for achada sem abrir o bruto; pivotar o resumo se não for |
| redação cobre os formatos de segredo mais comuns sem apagar a causa | viabilidade | alta | média | suíte com formatos plantados e causa preservada | perseverar com cobertura provada; encerrar formato que apague a causa |
| allowlist é simples de configurar nos três clientes citados | factibilidade | média | média | seguir o guia em cliente limpo e registrar atrito | pivotar o guia se a configuração travar |
| marca de dado não confiável reduz obediência a instrução do log | desejabilidade | alta | baixa | cenário de injeção em log de exemplo | perseverar se o agente tratar como dado; reforçar a marca se não |
| limites padrão bastam para log típico de aplicação | viabilidade | média | baixa | log grande sintético dentro dos limites | ajustar padrão com evidência, sem inventar uso real |
| manutenção dos padrões de redação cabe em passada curta | factibilidade | média | média | adicionar um padrão com teste e medir o esforço | perseverar se o ciclo for curto |

### Mapa de impacto

Objetivo mensurável no centro, atores que podem ajudar ou bloquear, impacto como mudança de comportamento observável, entregável ligado a impacto nomeado e suposição testável, sem entrega órfã. Fonte: Gojko Adzic, Impact Mapping. Replanejamento registrado quando o impacto for atingido ou a entrega não mover o comportamento.

Objetivo: diagnósticos de erro concluídos a partir de log resumido e redigido, sem o agente precisar ler o arquivo bruto inteiro.

| Ator | Impacto (comportamento observável) | Entregável | Suposição testável |
|---|---|---|---|
| pessoa que depura com agente | passa a pedir resumo redigido antes do arquivo bruto | guia de allowlist e leitura guiada | o resumo basta para achar a causa no exemplo |
| agente de IA | trata trecho de log como dado, nunca como ordem | marca de dado não confiável em todo retorno | a marca muda o comportamento no cenário plantado |
| mantenedor | adiciona padrão de redação sempre com teste | caso plantado por formato | o ciclo padrão mais teste é curto |
| dono da máquina | configura só os diretórios de log necessários | exemplo mínimo de LOGS_MCP_DIRS | exemplo curto reduz exposição por engano |

## Teste de porta falsa e sensibilidade de preço, 28/12/2026

### Teste de porta falsa

Funcionalidade candidata, ainda sem demanda provada: ferramenta de linha do tempo do incidente, que junta os erros de vários arquivos de log numa sequência única por horário. Ponto de entrada real, no lugar onde a necessidade aparece: item na lista de ferramentas do README, onde quem instala procura o que o servidor sabe fazer, sugerindo disponibilidade sem afirmar que já existe. Hipótese declarada antes de qualquer exposição: quem depura com agente quer a sequência do incidente sem abrir arquivo por arquivo. Limiar de decisão definido antes da exposição: construir só se, numa janela de 14 dias, os pedidos de aviso forem pelo menos 20 e superarem metade dos cliques registrados, com expostos, cliques e pedidos de aviso contados na janela e anotados nesta seção antes de decidir. O clique leva a aviso honesto de que ainda não existe, com pedido de aviso opcional, sem cobrar por algo inexistente e sem coletar dado além do pedido. Registro do resultado: não executado até 28/12/2026, nenhum número de expostos, cliques ou pedidos é afirmado; quando a janela rodar, hipótese, limiar, contagens e decisão tomada entram nesta seção. Retirada: a porta sai do lugar de exposição ao fim da janela, construída ou não a funcionalidade, e não fica no ar como promessa.

### Sensibilidade de preço de Van Westendorp

Decisão de preço ainda sem faixa provada. Conceito precificado, declarado antes da coleta: pacote de suporte e padrões de redação brasileiros mantidos, com atualização mensal dos formatos de Pix, NF-e e certificado. Unidade de cobrança: reais por mês, por equipe que usa o servidor em produção. Perfil de quem responde: desenvolvedor e SRE que diagnosticam erro em produção com agente. Tamanho da amostra planejado: estimativa de planejamento: 30 respostas válidas antes de ler qualquer faixa. As quatro perguntas abertas, nesta ordem de leitura: a que preço seria barato demais, a ponto de duvidar da qualidade; a que preço seria barato; a que preço seria caro; a que preço seria caro demais para considerar. Resposta fora da ordem crescente entre as quatro é contada como inválida, registrada com o motivo e fora das curvas, pelo critério declarado aqui antes da coleta. Com as respostas válidas, as curvas acumuladas das quatro respostas definem a faixa aceitável entre o ponto de barateza marginal e o ponto de encarecimento marginal; o ponto de indiferença e o ponto ótimo entram só como referência de percepção, nunca como demanda provada. A decisão final cruza a faixa com custo, margem e teste real de compra antes de qualquer preço publicado. Registro: coleta não executada até 28/12/2026; conceito, unidade, perfil e amostra planejada ficam registrados aqui, e respostas inválidas, curvas, os quatro pontos e a decisão tomada entram nesta seção quando a coleta rodar. Nenhum preço, demanda ou resultado é afirmado sem essa prova.

## Análise conjunta de escolha, 30/12/2026
Decisão que esta análise sustenta: montar o pacote de suporte e padrões brasileiros mantidos sem adivinhar o que a equipe de produção valoriza quando o agente lê o log. Em vez de perguntar atributo por atributo, a pessoa escolhe entre perfis completos combinados, e a troca que ela aceita em cada escolha é o que revela o peso de cada atributo.
Quem escolhe: desenvolvedor e SRE que diagnosticam erro em produção com agente e hoje fazem busca manual no terminal. Só entra na amostra quem vive a situação descrita, e a triagem é registrada junto das respostas.
Atributos e níveis, todos tirados do produto real e das candidatas já registradas neste documento:
- cobertura dos padrões de erro brasileiros: Pix, NF-e e SEFAZ, certificado digital e gateways; ou só Pix e NF-e; ou nenhum padrão brasileiro, só leitura genérica.
- explicação do erro: em português simples com o próximo passo sugerido; ou resumo técnico curto; ou só o trecho bruto do log.
- redação de segredos na saída: em toda ferramenta, antes de qualquer trecho sair; ou só no resumo; ou desligável pela equipe.
- atualização dos padrões mantidos: mensal, acompanhando formato novo de Pix, NF-e e certificado; ou trimestral; ou só quando a equipe pedir.
- preço do pacote por equipe: menor, intermediário ou maior dentro da faixa que a coleta de sensibilidade de preço vier a indicar, sem valor fechado antes dela.
Proibição declarada antes de montar os perfis: nenhum perfil oferece leitura fora da lista de caminhos permitidos nem saída sem redação como padrão, porque só leitura com lista permitida e redação são o núcleo de segurança do servidor e não viram moeda de troca na escolha. Combinação proibida não entra em perfil nenhum, nem para testar limite.
Tarefa de escolha: em cada tarefa, dois ou três perfis completos lado a lado, mais a opção de não escolher nenhum, e a pessoa marca um. estimativa de planejamento: 10 tarefas por pessoa, com a ordem dos perfis variando entre pessoas para não premiar a primeira posição. Perfil repetido de conferência entra no meio sem aviso, e resposta incoerente com ela é marcada antes da leitura.
Hipótese declarada antes da coleta: a explicação em português simples com próximo passo pesa mais que a frequência de atualização dos padrões, e a redação em toda saída é tratada como obrigação, não como diferencial. Hipótese é aposta registrada, não resultado.
Amostra alvo: estimativa de planejamento: 30 pessoas válidas do perfil acima, antes de ler qualquer utilidade. É estimativa de planejamento declarada como estimativa, não contagem de gente já ouvida.
Leitura, só depois da coleta: utilidades parciais por nível de cada atributo e importância relativa de cada atributo calculadas das escolhas, com a incerteza declarada ao lado. Simulação de perfil novo só dentro dos níveis testados, nunca extrapolando nível que ninguém escolheu. A decisão final cruza utilidade e importância com custo de construir e manter cada nível e com teste real de compra, porque escolha declarada em tarefa não é compra.
Registro: análise NÃO executada até 30/12/2026, sem coleta, sem respondente e sem utilidade calculada. Nenhum número de demanda, preferência ou preço é afirmado aqui. Quando a coleta rodar, amostra real, tarefas aplicadas, utilidades parciais, importância relativa, simulações dentro dos níveis testados e a decisão tomada entram nesta seção, e a hipótese acima é conferida contra o resultado.

## Priorização MoSCoW por prazo fixo, 31/12/2026

Prazo fechado nomeado: a primeira versão pública utilizável do servidor MCP de logs, com as seis ferramentas respondendo sobre arquivo real de aplicação, fechada em quatro semanas contadas da abertura do ciclo de entrega. A data desse marco não se move quando o trabalho aperta; quem cede é o escopo, rebaixando ou cortando requisito pelas categorias abaixo. Nenhuma data de cliente, demanda, usuário, métrica ou preço é afirmada aqui como fato: o marco é a entrega do próprio produto, e a classificação vale para esse prazo.

Repartição do esforço do prazo: Must Have com 55 por cento, abaixo do teto de sessenta por cento; Should Have com 25 por cento; Could Have com 20 por cento, em torno de vinte por cento como contingência que absorve atraso sem tocar no núcleo. Must Have só entra quando, sem o item, a entrega perde o sentido ou fica ilegal, insegura ou inviável.

### Must Have, sem o qual a entrega não sai neste prazo

- leitura somente dentro da lista de caminhos permitidos, com recusa de caminho fora dela e de travessia de diretório: sem essa cerca o agente alcança arquivo que ninguém autorizou e a entrega nasce insegura, perdendo o sentido de diagnóstico controlado.
- redação de segredos em toda saída das ferramentas, antes de qualquer trecho de log sair do servidor: trecho bruto com senha ou token vazaria para o contexto do agente, e produto de log que vaza segredo é inviável em produção.
- explicação do último erro em português simples, cobrindo os padrões brasileiros de Pix, NF-e, SEFAZ e certificado digital: é a promessa central registrada no README; sem ela resta busca genérica igual à que já existe em inglês.

### Should Have, importante e cortável se o prazo apertar

- resumo do log por janela de tempo com contagem de erros repetidos: acelera o diagnóstico de incidente longo, mas o erro explicado sozinho já entrega valor no prazo.
- atualização mensal dos padrões brasileiros mantidos: mantém a cobertura viva depois da entrega, sem bloquear a primeira versão.

### Could Have, contingência em torno de vinte por cento do esforço

- explicação com próximo passo sugerido por tipo de erro conhecido: ajuda quem está de plantão, e entra só se a folga do prazo permitir sem tocar nos itens obrigatórios.
- filtro por serviço e por nível de severidade na leitura: refina a busca em arquivo grande, mas a leitura permitida já resolve o caso principal.

### Won't Have this time, exclusão registrada para este prazo

- escrita, rotação ou apagamento de arquivo de log pelo servidor: exclusão registrada para este prazo: o servidor é só de leitura por princípio de segurança, e apagar log destruiria a evidência do incidente.
- leitura de log remoto em nuvem de terceiro com credencial guardada: exclusão registrada para este prazo: guardar credencial alheia amplia a superfície de ataque e não cabe no ciclo fechado.

Se um padrão novo de erro aparecer no meio do ciclo, ele entra na fila de atualização e não empurra a data: quem cede é o escopo, nunca o prazo nomeado acima. Item que mudar de categoria só muda com registro datado nesta seção, com o motivo escrito, para a exclusão registrada não voltar por conversa informal.

## Pontuação RICE e OKR, 01/01/2027

### Pontuação RICE das iniciativas candidatas (A198)

Quem está de plantão não precisa de mais uma busca em arquivo: precisa saber qual erro brasileiro derrubou o Pix, a NF-e ou o certificado, e qual é o próximo passo. As candidatas abaixo disputam o roteiro do servidor de logs e foram pontuadas para esse momento de incidente, não para uso tranquilo de escritório.

Período nomeado: trimestre. Alcance em sessões de diagnóstico estimadas no cenário de planejamento: número declarado como estimativa de planejamento para comparar candidatas, nunca métrica de usuário, demanda ou receita afirmada como fato, porque não há medição de uso registrada neste documento. Impacto por pessoa na escala fixa de 3 maciço, 2 alto, 1 médio, 0,5 baixo e 0,25 mínimo. Confiança em 100, 80 ou 50 por cento conforme a evidência da estimativa. Esforço total de produto, design e engenharia em pessoas-mês, com mínimo de meio mês. Fórmula refeita em cada linha: pontuação igual a alcance vezes impacto vezes confiança, dividido pelo esforço.

| Iniciativa candidata | Alcance estimado | Impacto | Confiança | Esforço em pessoas-mês | Pontuação RICE |
|---|---|---|---|---|---|
| próximo passo sugerido por padrão brasileiro conhecido, cobrindo Pix, SEFAZ e certificado digital | 380 | 2 | 80 por cento | 0,5 | 1216 |
| resumo por janela de tempo com erros repetidos agrupados e contados | 420 | 2 | 80 por cento | 1 | 672 |
| filtro por serviço e por nível de severidade na leitura permitida | 300 | 1 | 80 por cento | 0,5 | 480 |
| atualização mensal dos padrões brasileiros com registro do que entrou e do que saiu | 350 | 1 | 50 por cento | 0,5 | 350 |
| linha do tempo do incidente exportável para colar no registro do chamado | 180 | 2 | 50 por cento | 1,5 | 120 |

Motivo de cada estimativa, na mesma ordem da tabela:

- próximo passo sugerido por padrão brasileiro conhecido, cobrindo Pix, SEFAZ e certificado digital: transforma explicação em ação de plantão, que é onde o tempo de indisponibilidade mora.
- resumo por janela de tempo com erros repetidos agrupados e contados: incidente longo vira retrato curto sem ler milhares de linhas repetidas.
- filtro por serviço e por nível de severidade na leitura permitida: refina arquivo grande de aplicação com vários serviços misturados.
- atualização mensal dos padrões brasileiros com registro do que entrou e do que saiu: padrão velho explica errado quando o gateway muda a mensagem.
- linha do tempo do incidente exportável para colar no registro do chamado: ajuda o pós-incidente, mas não encurta o diagnóstico ao vivo.

Ordenação resultante: 1º próximo passo sugerido por padrão brasileiro conhecido, cobrindo Pix, SEFAZ e certificado digital (1216); 2º resumo por janela de tempo com erros repetidos agrupados e contados (672); 3º filtro por serviço e por nível de severidade na leitura permitida (480); 4º atualização mensal dos padrões brasileiros com registro do que entrou e do que saiu (350); 5º linha do tempo do incidente exportável para colar no registro do chamado (120). Limiar de corte deste ciclo: pontuação de 450 ou mais entra no próximo ciclo, o que seleciona 3 de 5 candidatas; abaixo do limiar, a iniciativa fica na fila e só sobe com estimativa nova registrada. A ordem não é regra rígida diante de dependência obrigatória ou item indispensável: item fora da ordem exige motivo escrito e datado nesta seção, e a tabela é reavaliada quando qualquer estimativa mudar.

### OKR do ciclo (A202)

O rumo deste ciclo é simples de dizer e difícil de fingir: o agente explica o erro brasileiro sem deixar segredo escapar na explicação. Se a redação falhar uma vez, o objetivo falhou, por mais bonita que a resposta pareça.

Ciclo declarado: primeiro trimestre de 2027. Objetivo qualitativo: diagnóstico de erro brasileiro em linguagem simples vira o caminho padrão do agente, sem vazamento de segredo em nenhuma saída.

Resultados-chave mensuráveis, cada um com valor de partida verificável no estado atual do produto, meta do ciclo e evidência fácil de conferir. Nenhum cliente, demanda ou métrica de uso é inventado como fato: partida é o que o repositório mostra hoje, e meta é compromisso de produto, não promessa a terceiro.

- Resultado-chave 1: famílias de erro brasileiro explicadas com teste próprio, de Pix e NF-e a certificado e gateways. Partida: 4 famílias nomeadas no README. Meta: 8 famílias com explicação e teste publicados. Evidência: contagem das famílias no repositório e suíte verde no CI.
- Resultado-chave 2: ferramentas com redação de segredos e lista de caminhos provadas por teste adversário. Partida: 6 ferramentas existentes, sem contagem publicada por ferramenta neste documento. Meta: 6 de 6 ferramentas contadas e provadas, uma a uma. Evidência: tabela por ferramenta amarrada aos testes que rodam no CI.
- Resultado-chave 3: cenários de erro brasileiro reproduzíveis na demonstração e na suíte. Partida: demonstração mostra as 6 ferramentas respondendo, sem contagem de cenários publicada. Meta: 10 cenários reproduzíveis com saída esperada conferida. Evidência: cenários versionados executados na demonstração e no CI.

Conferência ao longo do ciclo registrada e datada nesta seção, sem transformar a lista em lista de tarefas: resultado-chave descreve resultado, não atividade. Ao fim do ciclo, nota de 0 a 1 por resultado a partir da evidência, com média em torno de 0,6 a 0,7 tratada como sinal de ambição saudável e nota cheia repetida tratada como meta pouco ambiciosa para o ciclo seguinte. A nota nunca avalia pessoa.

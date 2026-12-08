/**
 * Base de conhecimento de erros — o diferencial brasileiro do logs-mcp.
 *
 * Cada padrão casa com mensagens reais de log (regex sobre o texto) e
 * devolve uma explicação em pt-BR simples: o que significa, causas
 * prováveis e próximos passos. Os padrões marcados `brasileiro: true`
 * são específicos do ecossistema brasileiro (Pix, NF-e/SEFAZ, gateways
 * de pagamento, certificado digital, bancos) — nenhum dos servidores
 * de log existentes explica esses erros em linguagem simples.
 *
 * Regras da base:
 * - A explicação é um GUIA, não um diagnóstico definitivo: ela diz o
 *   que o erro significa e por onde investigar, e sempre manda conferir
 *   o contexto (o que mudou no deploy, o horário, o volume).
 * - Nenhum padrão executa nada nem sugere comando destrutivo.
 * - O padrão genérico (último) sempre casa — `explicar_erro` nunca
 *   volta de mãos vazias.
 */

export interface PadraoErro {
  id: string;
  nome: string;
  categoria: string;
  /** Verdadeiro quando o padrão é específico do Brasil. */
  brasileiro: boolean;
  /** Gravidade típica: alta = indisponibilidade, media = degradação. */
  gravidade: "alta" | "media" | "baixa";
  regex: RegExp;
  oQueSignifica: string;
  causasProvaveis: string[];
  proximosPassos: string[];
}

export const PADROES_ERRO: PadraoErro[] = [
  {
    id: "pix-timeout",
    nome: "Timeout no Pix (PSP)",
    categoria: "Pagamento / Pix",
    brasileiro: true,
    gravidade: "alta",
    regex: /pix.{0,80}(timeout|tempo esgotado|expirad)|timeout.{0,60}pix|qr\s?code expirado|chave pix (inválida|invalida|não encontrada|nao encontrada)/i,
    oQueSignifica:
      "A cobrança Pix não foi concluída a tempo: ou o QR Code expirou antes do pagamento, ou o provedor de pagamento (PSP) não respondeu dentro do prazo. O dinheiro NÃO saiu da conta do pagador por causa desse erro — a cobrança ficou pendente ou expirou.",
    causasProvaveis: [
      "QR Code estático/dinâmico com prazo de expiração curto demais para o fluxo de pagamento.",
      "PSP (banco ou provedor Pix) lento ou fora do ar no momento da cobrança.",
      "Chave Pix digitada ou cadastrada errada (CPF, e-mail, telefone ou aleatória).",
      "Timeout da aplicação menor que o tempo de resposta do PSP.",
    ],
    proximosPassos: [
      "Confira no painel do PSP se a cobrança existe e qual o status dela (criada, expirada, paga).",
      "Gere um novo QR Code e teste o pagamento com valor de R$ 0,01 em ambiente de homologação.",
      "Verifique a chave Pix cadastrada e o prazo de expiração configurado.",
      "Se o PSP estava fora do ar, registre o horário e avise o time de suporte do provedor.",
    ],
  },
  {
    id: "nfe-sefaz",
    nome: "Rejeição de NF-e na SEFAZ",
    categoria: "Fiscal / NF-e",
    brasileiro: true,
    gravidade: "alta",
    regex: /sefaz|nfe|nf-e|cstat|rejei[cç][aã]o|retorno da sefaz|cclassTrib|grupo IBS\/CBS|CST (inválido|invalido|incorreto)/i,
    oQueSignifica:
      "A nota fiscal foi recusada pela SEFAZ (a secretaria da fazenda do estado). Não é erro de conexão: a nota chegou lá, mas algum dado está errado ou faltando — geralmente CST, cClassTrib ou o grupo IBS/CBS da reforma tributária. Enquanto não corrigir, a operação fica parada: sem nota autorizada, não há venda nem transporte legal da mercadoria.",
    causasProvaveis: [
      "CST ou cClassTrib errado para o produto (tabela desatualizada ou classificação errada).",
      "Grupo IBS/CBS ausente ou incompleto na nota (obrigatório desde 03/08/2026, NT 2025.002).",
      "Certificado digital vencido ou sem acesso no momento da transmissão.",
      "SEFAZ do estado fora do ar ou em contingência (verifique o status no portal da SEFAZ).",
    ],
    proximosPassos: [
      "Leia o código de rejeição (cStat) e a mensagem exata da SEFAZ no log — ele diz o campo errado.",
      "Valide o XML da nota antes de transmitir (o projeto nota-certa faz isso offline).",
      "Confira a validade do certificado digital e a tabela de CST/cClassTrib vigente.",
      "Se a SEFAZ estiver fora do ar, ative a contingência (FS-DA ou EPEC) e não reenvie a mesma nota em loop.",
    ],
  },
  {
    id: "certificado-digital",
    nome: "Certificado digital vencido ou inválido",
    categoria: "Fiscal / Certificado",
    brasileiro: true,
    gravidade: "alta",
    regex: /certificado (digital )?(vencido|expirado|inválido|invalido|não confiável|revogado)|CERT_HAS_EXPIRED|certificate (has )?expired|unable to verify.*certificate|self.signed certificate/i,
    oQueSignifica:
      "O certificado digital (A1 ou A3) usado para assinar ou transmitir algo venceu, foi revogado ou não é confiável. Sem certificado válido, a aplicação não consegue provar quem ela é — NF-e, conexões TLS com cliente e integrações com bancos param de funcionar.",
    causasProvaveis: [
      "Certificado A1 vencido (validade típica de 1 ano) e ninguém foi avisado.",
      "Certificado A3 (token/cartão) desconectado ou com driver desatualizado.",
      "Cadeia de certificação incompleta no servidor (faltou o intermediário).",
      "Relógio do servidor errado (data no futuro ou no passado invalida o certificado).",
    ],
    proximosPassos: [
      "Confira a data de validade do certificado e renove com antecedência (coloque um alerta 30 dias antes).",
      "Verifique a data/hora do servidor — relógio errado invalida certificado bom.",
      "Teste a cadeia completa (certificado + intermediários) com uma conexão de teste.",
    ],
  },
  {
    id: "gateway-pagamento",
    nome: "Falha no gateway de pagamento brasileiro",
    categoria: "Pagamento / Gateway",
    brasileiro: true,
    gravidade: "alta",
    regex: /mercado pago|mercadopago|pagseguro|pagbank|stone|rede|getnet|cielo|asaas|abacatepay|efi|gerencianet|payment (gateway )?(error|failed|timeout)|checkout (error|failed)|cartão (recusado|negado)|card declined|insufficient funds|saldo insuficiente/i,
    oQueSignifica:
      "O pagamento não passou pelo gateway (Mercado Pago, PagSeguro, Stone, Cielo, Rede ou outro). Pode ser recusa do cartão/banco, saldo insuficiente, ou falha do próprio gateway. O pedido fica sem pagamento confirmado — não libere o produto/serviço até confirmar o status.",
    causasProvaveis: [
      "Cartão recusado pelo banco emissor (limite, bloqueio, suspeita de fraude).",
      "Saldo insuficiente na conta do pagador.",
      "Gateway fora do ar ou com lentidão (verifique a página de status do provedor).",
      "Dados do cartão incompletos ou token de pagamento expirado.",
    ],
    proximosPassos: [
      "Confira o código de retorno do gateway no log — ele diz o motivo exato da recusa.",
      "Não tente cobrar o mesmo cartão em loop: após 2-3 tentativas, oriente o cliente a usar outro meio.",
      "Verifique o status do gateway no momento do erro.",
      "Se for recusa por suspeita de fraude, oriente o cliente a falar com o banco dele.",
    ],
  },
  {
    id: "econnrefused",
    nome: "Conexão recusada (serviço fora do ar)",
    categoria: "Rede / Conexão",
    brasileiro: false,
    gravidade: "alta",
    regex: /ECONNREFUSED|connection refused|conexão recusada|connect ECONNREFUSED|failed to connect/i,
    oQueSignifica:
      "A aplicação tentou falar com outro serviço (banco de dados, API, fila, cache) e a conexão foi recusada na porta. É como ligar para um número e ouvir 'não existe': o serviço não está ouvindo naquela porta — porque está parado, ou porque o endereço/porta está errado.",
    causasProvaveis: [
      "O serviço de destino (banco, API, Redis, fila) está parado ou não subiu após o deploy.",
      "Endereço (host) ou porta errados na configuração.",
      "Firewall ou regra de rede bloqueando a porta.",
      "O serviço subiu em outra porta (ex.: variável de ambiente com a porta antiga).",
    ],
    proximosPassos: [
      "Confira se o serviço de destino está rodando (status do processo/container).",
      "Teste a conexão manualmente a partir da mesma máquina (ex.: telnet/curl para host:porta).",
      "Compare host e porta da configuração com os valores reais do ambiente.",
      "Veja no log o que mudou antes do primeiro erro: deploy, reinício ou mudança de rede.",
    ],
  },
  {
    id: "timeout-rede",
    nome: "Timeout de rede ou de requisição",
    categoria: "Rede / Conexão",
    brasileiro: false,
    gravidade: "media",
    regex: /ETIMEDOUT|timeout|tempo esgotado|timed out|request timed out|read timed out|gateway timeout|504/i,
    oQueSignifica:
      "Uma operação demorou mais que o tempo limite e foi abortada. Não quer dizer que o outro lado caiu — quer dizer que ele não respondeu a tempo. O pedido pode ter sido processado do outro lado mesmo com o timeout, então cuidado com retentativa sem idempotência (pode duplicar cobrança, pedido ou e-mail).",
    causasProvaveis: [
      "O serviço de destino está lento (sobrecarga, consulta pesada, fila cheia).",
      "Rede lenta ou instável entre os serviços.",
      "Timeout configurado curto demais para a operação (ex.: relatório pesado com timeout de 5 s).",
      "Dependência externa (API de terceiro) fora do ar ou lenta.",
    ],
    proximosPassos: [
      "Verifique a latência do serviço de destino no horário do erro (métricas/monitoramento).",
      "Confira se a operação foi concluída do outro lado antes de tentar de novo.",
      "Aumente o timeout só depois de entender por que está lento — timeout maior esconde lentidão.",
      "Se for dependência externa, confira a página de status do fornecedor.",
    ],
  },
  {
    id: "eaddrinuse",
    nome: "Porta já em uso",
    categoria: "Processo / Porta",
    brasileiro: false,
    gravidade: "media",
    regex: /EADDRINUSE|address already in use|porta (já )?em uso|address in use/i,
    oQueSignifica:
      "A aplicação tentou abrir uma porta de rede que já está ocupada por outro processo. Em geral, a aplicação já está rodando (e o deploy tentou subir uma segunda cópia) ou outro serviço pegou a porta.",
    causasProvaveis: [
      "Uma instância antiga da aplicação continua rodando (deploy sem parar a anterior).",
      "Outro serviço está usando a mesma porta.",
      "O processo anterior não liberou a porta ao encerrar (crash sem limpeza).",
    ],
    proximosPassos: [
      "Liste o que está ouvindo na porta e identifique o processo.",
      "Pare a instância antiga antes de subir a nova (ou use outra porta).",
      "Se o deploy sempre deixa processo velho, revise o script de parada/reinício.",
    ],
  },
  {
    id: "oom",
    nome: "Memória esgotada (OOM)",
    categoria: "Recurso / Memória",
    brasileiro: false,
    gravidade: "alta",
    regex: /ENOMEM|out of memory|heap out of memory|JavaScript heap|OutOfMemoryError|memory exhausted|Cannot allocate memory|OOM killed/i,
    oQueSignifica:
      "A aplicação ficou sem memória e o processo morreu (ou foi morto pelo sistema). É um dos erros mais graves: o serviço cai de repente, sem responder, e pode reiniciar em loop se o problema voltar a cada subida.",
    causasProvaveis: [
      "Vazamento de memória: a aplicação guarda dados e nunca libera (cache sem limite, listener sem remoção).",
      "Carga maior que a memória disponível (pico de tráfego, arquivo gigante carregado inteiro).",
      "Limite de memória do container/processo menor que o necessário.",
      "Consulta que traz o banco inteiro para a memória em vez de paginar.",
    ],
    proximosPassos: [
      "Verifique o uso de memória antes da queda (métricas) e o que a aplicação estava processando.",
      "Procure por operações que carregam tudo na memória (arquivo grande, lista sem paginação).",
      "Aumente a memória só como paliativo — vazamento volta a estourar o novo limite.",
      "Se o processo reinicia em loop, pare o tráfego e investigue com o heap/profile antes de subir de novo.",
    ],
  },
  {
    id: "disco-cheio",
    nome: "Disco cheio",
    categoria: "Recurso / Disco",
    brasileiro: false,
    gravidade: "alta",
    regex: /ENOSPC|no space left on device|disk full|disco cheio|No space left/i,
    oQueSignifica:
      "O disco onde a aplicação escreve acabou. Nada mais pode ser gravado: logs, uploads, banco de dados e arquivos temporários falham. É um erro que derruba tudo de uma vez e costuma vir de log ou backup que cresceu sem limpeza.",
    causasProvaveis: [
      "Logs sem rotação/limpeza crescendo sem parar.",
      "Backups ou arquivos temporários acumulados.",
      "Uploads de usuários sem limite de tamanho ou de retenção.",
      "Banco de dados crescendo sem manutenção (WAL, binlog, índices).",
    ],
    proximosPassos: [
      "Libere espaço com urgência: apague logs antigos (nunca o log atual) e temporários.",
      "Descubra o que mais ocupa espaço e configure rotação/limpeza automática.",
      "Verifique se o banco precisa de manutenção (vacuum, purga de binlog).",
      "Coloque um alerta de disco (ex.: avisar aos 80%) para não descobrir só quando estourar.",
    ],
  },
  {
    id: "banco-conexoes",
    nome: "Banco de dados: conexões esgotadas ou falha de autenticação",
    categoria: "Banco de dados",
    brasileiro: false,
    gravidade: "alta",
    regex: /too many connections|connection pool|pool (exhausted|timeout)|FATAL: password authentication failed|password authentication failed|deadlock|database.*(unavailable|down)|could not connect to server|ECONNRESET.*(postgres|mysql|mongo)|remaining connection slots/i,
    oQueSignifica:
      "A aplicação não conseguiu usar o banco de dados: ou as conexões acabaram (todo mundo esperando uma conexão livre), ou a senha/usuário está errado, ou o banco está fora do ar. Sem banco, quase toda operação falha.",
    causasProvaveis: [
      "Pool de conexões pequeno para a carga (ou conexão vazando sem devolver ao pool).",
      "Senha ou usuário do banco errado após mudança de ambiente/deploy.",
      "Banco de dados parado, reiniciando ou sem aceitar conexões.",
      "Deadlock: duas transações travadas esperando uma pela outra.",
    ],
    proximosPassos: [
      "Confira se o banco está no ar e aceitando conexões.",
      "Verifique usuário/senha/host do banco na configuração do ambiente.",
      "Veja o número de conexões ativas no banco — se está no teto, o pool precisa crescer ou o vazamento ser corrigido.",
      "Em caso de deadlock, o log do banco diz quais tabelas travaram — revise a ordem das escritas.",
    ],
  },
  {
    id: "http-5xx",
    nome: "Erro 500/502/503/504 (servidor)",
    categoria: "HTTP / Servidor",
    brasileiro: false,
    gravidade: "alta",
    regex: /" (500|502|503|504) |status (500|502|503|504)\b|HTTP\/[\d.]+ (500|502|503|504)|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Time-out/i,
    oQueSignifica:
      "O servidor respondeu que falhou (500 = erro interno, 502 = gateway ruim, 503 = serviço indisponível, 504 = tempo esgotado no gateway). O cliente fez o pedido certo; quem falhou foi o servidor ou algo atrás dele. O detalhe real está no log do servidor — o código sozinho não diz a causa.",
    causasProvaveis: [
      "Exceção não tratada no código (null, divisão por zero, chave ausente).",
      "Serviço atrás do gateway parado (502) ou sobrecarregado (503).",
      "Deploy com erro: dependência faltando, variável de ambiente ausente, migração não aplicada.",
    ],
    proximosPassos: [
      "Busque o stack trace no log do servidor no mesmo instante do erro 5xx.",
      "Confira o que mudou no último deploy (código, variável de ambiente, migração).",
      "Se for 502/503, verifique se o serviço de trás está no ar e com recursos.",
    ],
  },
  {
    id: "http-4xx",
    nome: "Erro 400/401/403/404 (cliente)",
    categoria: "HTTP / Cliente",
    brasileiro: false,
    gravidade: "baixa",
    regex: /" (400|401|403|404) |status (400|401|403|404)\b|HTTP\/[\d.]+ (400|401|403|404)|Unauthorized|Forbidden|Not Found|Bad Request/i,
    oQueSignifica:
      "O servidor recusou o pedido do cliente: 400 = pedido malformado, 401 = sem autenticação (token ausente/expirado), 403 = sem permissão, 404 = recurso não existe. Em geral não é falha do servidor — é o cliente pedindo errado ou sem credencial. Vale investigar quando o volume dispara de repente (pode ser ataque ou cliente quebrado).",
    causasProvaveis: [
      "Token expirado ou ausente (401) — o cliente precisa renovar a autenticação.",
      "Usuário sem permissão para aquele recurso (403).",
      "URL ou ID errado (404) — link quebrado, recurso apagado.",
      "Corpo da requisição inválido (400) — campo faltando ou formato errado.",
    ],
    proximosPassos: [
      "Confira o padrão: é um cliente só ou muitos? Um pico repentino indica cliente quebrado ou varredura.",
      "Para 401 em massa, verifique a expiração/renovação de tokens.",
      "Para 404 em massa, confira se uma rota mudou no deploy e o cliente ainda usa a antiga.",
    ],
  },
  {
    id: "dns",
    nome: "Falha de DNS (nome não resolve)",
    categoria: "Rede / DNS",
    brasileiro: false,
    gravidade: "media",
    regex: /ENOTFOUND|getaddrinfo|DNS.*(fail|error|not found)|Name or service not known|Temporary failure in name resolution/i,
    oQueSignifica:
      "A aplicação tentou resolver um nome (ex.: api.exemplo.com) e o DNS não respondeu ou disse que o nome não existe. Sem DNS, nenhum serviço externo é alcançável — nem banco por nome, nem API, nem e-mail.",
    causasProvaveis: [
      "Nome digitado errado na configuração (typo no host).",
      "DNS do ambiente fora do ar ou sem rota.",
      "O domínio expirou ou o registro foi apagado.",
    ],
    proximosPassos: [
      "Teste a resolução do nome a partir da mesma máquina (ex.: nslookup/dig).",
      "Confira o nome exato na configuração — um caractere errado basta.",
      "Se o DNS do ambiente falhou, verifique a configuração de rede/resolv.conf.",
    ],
  },
  {
    id: "arquivos-abertos",
    nome: "Arquivos abertos demais / pipe quebrado",
    categoria: "Recurso / Sistema",
    brasileiro: false,
    gravidade: "media",
    regex: /EMFILE|too many open files|Broken pipe|EPIPE|ENFILE/i,
    oQueSignifica:
      "O processo atingiu o limite de arquivos/conexões abertos ao mesmo tempo, ou tentou escrever num canal que o outro lado já fechou (broken pipe). É sintoma de vazamento (arquivo/conexão aberto e nunca fechado) ou de limite do sistema menor que a carga.",
    causasProvaveis: [
      "Arquivos ou conexões abertos sem fechar (vazamento de descritor).",
      "Limite do sistema (ulimit) baixo para a carga atual.",
      "Cliente desconectando no meio da resposta (broken pipe) — comum em download/stream.",
    ],
    proximosPassos: [
      "Verifique o número de descritores abertos pelo processo e o limite do sistema.",
      "Procure no código aberturas sem fechamento correspondente (arquivo, socket, stream).",
      "Broken pipe isolado é normal (cliente cancelou); em massa, investigue o cliente.",
    ],
  },
  {
    id: "generico",
    nome: "Erro sem padrão conhecido",
    categoria: "Geral",
    brasileiro: false,
    gravidade: "media",
    // Casa com qualquer texto — é o fallback, sempre por último.
    regex: /[\s\S]*/,
    oQueSignifica:
      "O log mostra um erro que não casa com nenhum padrão conhecido desta base. Isso não quer dizer que o erro é misterioso — quer dizer que a mensagem é específica desta aplicação. O caminho é ler o contexto: as linhas ao redor do erro costumam dizer o que a aplicação estava tentando fazer quando falhou.",
    causasProvaveis: [
      "Erro específico da regra de negócio desta aplicação (mensagem própria do código).",
      "Exceção de uma biblioteca com mensagem pouco descritiva.",
      "Falha intermitente (rede, dependência externa) que aparece e some.",
    ],
    proximosPassos: [
      "Leia as linhas imediatamente antes e depois do erro — o contexto diz o que estava acontecendo.",
      "Busque a mensagem exata no código (qual trecho a emite) e no rastreador de erros.",
      "Confira o horário: coincide com deploy, pico de tráfego ou manutenção?",
      "Se o erro se repete com o mesmo texto, use resumir_logs para ver a frequência e a primeira ocorrência.",
    ],
  },
];

/** Encontra o primeiro padrão que casa com o texto (ordem da base). */
export function encontrarPadrao(texto: string): PadraoErro {
  for (const padrao of PADROES_ERRO) {
    // O genérico é o último; ele casa com tudo por construção.
    padrao.regex.lastIndex = 0;
    if (padrao.regex.test(texto)) return padrao;
  }
  // Inalcançável na prática (o genérico sempre casa), mas fail-closed.
  return PADROES_ERRO[PADROES_ERRO.length - 1] as PadraoErro;
}

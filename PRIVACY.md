# Privacidade — logs-mcp

- **Telemetria de terceiros: nenhuma.** Sem analytics, pixel ou fonte
  externa rastreável na demonstração.
- **Dado local fica local.** O que a interface guarda no navegador
  (localStorage/IndexedDB, quando usa) serve só ao funcionamento no
  próprio dispositivo, com expiração e caminho de apagar/exportar na
  própria interface quando há dado do usuário.
- **Minimização:** só o campo necessário à tarefa; nada de CPF, senha
  ou dado sensível em log, URL ou armazenamento em claro.
- **Base legal e finalidade:** execução da tarefa pedida pelo usuário;
  nenhum compartilhamento com terceiros além do serviço que o próprio
  usuário configurar explicitamente.
- **Direitos:** apagar os dados locais do navegador encerra o
  tratamento local; dúvidas pelo canal do SECURITY.md.

## Encarregado pelo tratamento, artigo 41 da LGPD, registro de 2026-12-28

O fluxo real deste servidor é leitura de arquivo de log que quem opera aponta na própria máquina: o conteúdo pode conter dado pessoal de terceiros, por isso a resposta passa por redação de segredo, CPF, CNPJ, e-mail, telefone e cartão antes de voltar ao agente, com teto de tamanho e marcação de dado não confiável. Nada é enviado a serviço externo pelo projeto e não há telemetria.

Encarregado indicado para este repositório: o mantenedor do projeto, conta ManoelVictorD no GitHub, no papel de canal de comunicação com titulares e com a ANPD para este produto. Canal real já existente: issue pelos templates do repositório, conforme o SUPPORT.md, nunca com trecho de log real nem dado pessoal. Falha de segurança segue o canal privado do SECURITY.md.

O arquivo de log continua sob controle de quem opera; o encarregado deste repositório não recebe cópia e não pode excluir o que nunca chegou ao projeto.

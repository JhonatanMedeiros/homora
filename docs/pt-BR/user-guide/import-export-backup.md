# Importação, exportação e backup

Exportação e backup servem a finalidades diferentes. A exportação gera um arquivo portátil com cartões e organização; o backup preserva o banco de dados e deve ser acompanhado das chaves necessárias.

![Configurações de exportação e backup](../../screenshots/settings-backup.png)

## Importar e exportar

Nas configurações, exporte grupos, cartões e ordem em YAML ou JSON. Senhas, tokens, configurações de conexões de integração e IDs internos não são exportados, mas os endereços (cartões e links extras) são copiados exatamente como estão, inclusive parâmetros e fragmentos, e o arquivo pode conter nomes de conexões e widgets: revise-o antes de compartilhar.

A importação aceita formatos do Homora, Homepage e Dashy. Selecione o formato e o arquivo, revise o que será adicionado ou ignorado e confirme. Um arquivo que não seja YAML/JSON válido, ou que não seja uma configuração, mostra um erro no lugar da prévia. Não há substituição ou remoção de itens existentes. A permissão de rede privada, a página de destino e as cópias de runbooks e inventário pertencem ao arquivo em revisão: remover ou trocar o arquivo limpa essas escolhas, e uma resposta atrasada de um arquivo anterior é ignorada. Uma página comporta no máximo 40 widgets (500 no total): a prévia considera o que cada página de destino já tem, os widgets do Resumo que uma página nova recebe e a página escolhida, e lista como ignorado, com o motivo, cada widget que não cabe. O arquivo pode ter até 1 MB de texto, e menos quando tem muitas aspas ou quebras de linha, porque o pedido de importação o envolve em JSON; o Homora recusa um arquivo que não pode ser enviado, e o cartão de exportação avisa antes do download se o arquivo não poderia ser importado de novo. Páginas além do limite de 12 aparecem na prévia como não criadas, com seus grupos e widgets, antes de qualquer gravação. Nomes de páginas e de tipos de link são iguais sem distinguir maiúsculas nem a composição do acento ("Área" e "área"); páginas já gravadas com nomes gêmeos continuam como estão, e uma importação que cita uma delas informa a colisão e não une nada. Um card é o mesmo quando grupo, endereço e nome coincidem: dois cards com o mesmo grupo e endereço continuam dois na exportação e importação, e importar o mesmo arquivo de novo não adiciona nada. Um card do arquivo com o endereço de um card gravado com outro nome, sem par no arquivo, não é adicionado de novo: a prévia avisa que ele provavelmente foi renomeado aqui. O mesmo card repetido no arquivo é adicionado uma vez. A importação grava exatamente esse plano; ao escolher outra página de destino, a prévia é atualizada. Widgets, opções de monitoramento e links Docker desses formatos externos não são importados. O monitoramento em rede privada exige autorização explícita.

### Compartilhar uma cópia revisada

O arquivo acima é uma cópia **privada**: mantém os endereços exatamente como estão guardados. Para entregar uma
configuração a outra pessoa, use **Compartilhar uma cópia revisada** na mesma página de configurações
(`GET /api/config/export?share=true`). É um fluxo separado: mostra o que vai remover, você revisa e só então pode baixar.
Sua configuração e sua exportação privada nunca são alteradas, e nada sai da máquina até você baixar.

- **Sempre removidos:** dados de acesso (`usuario:senha@`), parâmetros de consulta e fragmentos nos endereços dos cards,
  endereços de verificação, links extras e endereços de ícones, além dos nomes de conexão dos widgets. Procedimentos e o
  inventário físico nunca entram numa cópia compartilhada, mesmo que você peça.
- **Sua escolha:** ocultar o host e a porta de endereços privados e locais de qualquer tipo (web, banco de dados,
  `tcp://` ou um host escrito sem
  esquema; faixas privadas, Tailscale `100.64.0.0/10`, `0.0.0.0` e nomes como `.lan`, `.local`,
  `.home.arpa`, `.internal` ou sem ponto), trocados por `local-host.invalid`; isso
  quebra o link, por isso vem desligado, remover as descrições dos cards e deixar de fora os widgets das páginas com
  os arranjos do Resumo, o CSS personalizado ou as entradas de capacidade e heartbeats.
- **A revisão** conta o que foi removido e lista cada endereço que mudou, com o que mudou, porque esses links podem
  deixar de funcionar como antes (um parâmetro de consulta removido costuma carregar um token ou uma visão de que o link
  precisa).
- **O que ela não faz:** remove os campos que conhece. Não detecta segredos digitados em nomes, descrições,
  configurações de widgets ou outros textos livres, então leia o arquivo antes de compartilhá-lo. O arquivo mantém o
  mesmo formato e é importado como qualquer outro.

## Procedimentos

Os [procedimentos](knowledge.md) ficam de fora, a menos que você ative **Incluir procedimentos** (`?runbooks=true`). O
arquivo leva o texto atual de cada um, se está arquivado, e os nomes e endereços dos monitores. Não leva soluções,
incidentes, execuções, anotações, autores nem histórico. Leia antes de compartilhar: procedimentos costumam descrever
sua rede.

A prévia mostra cada procedimento como novo, já existente ou em conflito. Os monitores são associados por endereço e
nome, incluindo os que o próprio arquivo adiciona; o que faltar ou for ambíguo é informado e fica sem vínculo. Um
procedimento cujo id ou título diz outra coisa nunca é sobrescrito: é ignorado, ou entra como cópia numerada se você
escolher **Importar procedimentos em conflito como cópias**. Entradas inválidas ou que parecem conter credenciais são
ignoradas. Um arquivo que não pode ser salvo por inteiro não altera nada. Vale o limite de 1 MB por arquivo.

Arquivos com procedimentos usam a versão 10 do formato, recusada por versões anteriores; os demais não mudam.

## Inventário

O [inventário físico](inventory.md) fica de fora, a menos que você ative **Incluir o inventário físico**. Esse arquivo
contém números de série, preços, anotações, locais e endereços de rede; veja
[Backup e transferência](inventory.md#backup-e-transferência).

## Ícones enviados

Um cartão com ícone da sua [biblioteca](appearance.md#biblioteca-de-ícones) é exportado como `upload-sha256:` seguido da
impressão digital da imagem, nunca pelo id. A importação o liga a um ícone com essa mesma imagem; sem ele, o cartão
mostra a inicial e a prévia avisa. Esses arquivos usam a versão 12 do formato, recusada por versões anteriores. As
imagens em si vão apenas no backup do banco.

## Backup e restauração

O banco contém cartões, o conhecimento e os procedimentos com histórico e execuções, conta, sessões e credenciais criptografadas. Guarde também a chave `.key`, o segredo de sessão `.session-secret` ou o valor de `HOMORA_SESSION_SECRET`, e, quando existentes, arquivos como `.proxmox` e `.background` e o diretório `.assets` (as bibliotecas de papéis de parede e de ícones; `bun run backup` já o copia). O segredo de sessão é necessário para restaurar a verificação em duas etapas. Proteja esses arquivos como protegeria o próprio banco.

Depois de uma queda de energia: o Homora grava no disco em lotes, e não a cada alteração, o que mantém a interface ágil e poupa cartões SD. Se a máquina perder energia ou o sistema operacional travar, os últimos segundos de alterações (um resultado de checagem, uma configuração recém-salva) podem se perder; o banco em si continua íntegro. Reiniciar ou parar só o Homora não perde nada. Os backups protegem contra o resto.

O utilitário cria uma cópia consistente sem sobrescrever um arquivo existente:

```bash
bun run backup data/homora.sqlite backups/homora.sqlite
```

Para restaurar, pare todos os processos do Homora que usam o banco, preserve o banco atual e restaure para um novo
arquivo junto com as chaves correspondentes. Aponte `HOMORA_DATABASE_PATH` para ele e inicie com
`HOMORA_ALERT_RESTORE_MODE=true` para pausar as entregas externas antes de iniciar os trabalhadores. O Homora não
identifica automaticamente um backup antigo; é necessário ativar esse modo na primeira inicialização.

A pausa persiste entre reinícios. Remova `HOMORA_ALERT_RESTORE_MODE` (ou defina `false`) e reinicie antes de escolher,
para evitar uma nova pausa em uma inicialização posterior. Em **Configurações → Canais e padrões**, revise as quantidades de
entregas e acompanhamentos pendentes e escolha retomar ou descartar o trabalho restaurado. Retomar pode repetir
notificações enviadas depois do backup; descartar cancela o trabalho pendente do backup, inclusive os alertas de capacidade (as quantidades também os listam). Novos alertas são preservados. Nenhuma notificação, alertas de capacidade incluídos, é enviada enquanto a pausa durar.
Durante a pausa, testes de canal e entregas externas não são executados. O `bun run backup` atual registra a data de
criação; em backups antigos ou externos, a data pode ser desconhecida e deve ser consultada nos seus registros.

No Docker Compose, depois de restaurar o banco e suas chaves com o serviço parado, inicie uma vez com
`HOMORA_ALERT_RESTORE_MODE=true docker compose up -d`, recrie o serviço sem a variável ou com `false` e faça a escolha
na interface. Use a mesma configuração com `compose.release.yml` se esse for o arquivo da instalação. Teste a
restauração antes de depender do backup. O [guia completo em inglês](/user-guide/import-export-backup) contém os
comandos para copiar o banco e as chaves de uma instalação Docker Compose.

Uma cópia feita com `bun run backup` retira o consentimento para coletar
[dispositivos de rede individuais](inventory.md#dispositivos-de-rede), e iniciar com `HOMORA_ALERT_RESTORE_MODE=true`
também. A cópia não leva o tráfego por cliente nem o [histórico de eventos da rede](inventory.md#eventos-e-incidentes)
inteiro: o que entrou e saiu, as mudanças de ponto de acesso e as lacunas. O modo de restauração apaga o mesmo do banco
restaurado. Os dispositivos ficam, com o endereço MAC, o hostname, o endereço e o ponto de acesso registrados por último,
assim como os perfis e os seus vínculos de topologia. Ligue a coleta de novo onde ainda quiser. O
[tráfego das interfaces](inventory.md#trafego) não identifica cliente: ele fica, e o registro também. Copiar os arquivos do
banco à mão mantém o consentimento e o histórico como estavam.

### Ensaiar uma restauração

Antes de substituir qualquer coisa, verifique uma cópia de backup. Pela linha de comando, com as chaves ao lado da cópia:

```bash
bun run restore:rehearse backups/homora.sqlite
docker compose exec backend bun scripts/restore-rehearsal.mjs /app/data/backup.sqlite
```

Em **Configurações → Importar, exportar e backup**, **Ensaiar uma restauração** lista as cópias de backup guardadas
na mesma pasta do banco de dados (`*.sqlite`, `*.sqlite3` ou `*.db`, exceto o próprio banco) e executa a mesma
verificação. A tela nunca recebe um caminho: só abre uma cópia que ela mesma listou.

A verificação trabalha numa cópia temporária privada, apagada em seguida. Não inicia integração, monitor nem worker,
não envia nada, não cria chave, não grava ao lado do original e não exibe nenhum valor secreto. Para cada componente
diz **OK**, **Aviso**, **Ausente** ou **Incompatível**:

| Componente            | O que verifica                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Arquivo               | A cópia existe e pode ser lida.                                                                                                |
| Integridade           | A verificação de integridade do próprio SQLite passa.                                                                          |
| Migrações             | Atual, mais antiga (será atualizada quando o Homora iniciar) ou gravada por versão mais nova, que não abre.                    |
| Chave de criptografia | O arquivo da chave ao lado da cópia abre uma amostra dos valores protegidos. Chave ausente e chave diferente são distinguidas. |
| Segredo de sessão     | Presente, ou definido no ambiente, quando existe conta.                                                                        |
| Imagens               | Cada papel de parede ou ícone guardado tem seu arquivo em `<banco>.assets/`.                                                   |
| Alertas pendentes     | Entregas e lembretes pendentes por tipo, com aviso se algum tiver mais de um dia.                                              |

Uma cópia de uma versão mais antiga pode não ter algumas tabelas; essas verificações aparecem como ignoradas, com aviso.
O comando sai com 0 quando a cópia pode ser restaurada (com ou sem avisos), 1 quando algum componente está ausente
ou incompatível e 2 para um comando errado. Um ensaio não é uma restauração: não prova que a cópia tem seus dados
mais recentes e testa só uma amostra dos valores protegidos.

### Simular uma migração

Em **Backup** você também vê o que importar esta instalação em outra faria, antes de mexer nela. Escolha **Simular em um
destino vazio** ou envie um arquivo de exportação do destino para comparar. O Homora nunca contata a outra instalação e
nada é gravado em nenhum dos lados.

O resultado usa o mesmo planejamento da prévia de importação e mostra como cada item terminaria: **preservado**,
**omitido de propósito** (já existe no destino) ou **aguardando uma escolha** (um endereço privado que precisa do seu
consentimento, ou uma página que não cabe no limite). Mostra também as contagens aqui, lá agora e lá depois, o que já
existe no destino, widgets que citam uma conexão (que você liga de novo lá), o tamanho do pedido e o que um arquivo
portátil nunca leva: credenciais, conexões de integrações, exceções de TLS, imagens de fundo, histórico e contas.

### Voltar para uma versão anterior

As migrações do banco só avançam: uma versão anterior não abre um banco migrado por uma mais nova. Antes de atualizar,
faça um backup. Para voltar, pare o serviço, restaure esse banco **junto com** as chaves, o `<database>.background` e o
diretório `<database>.assets/` do mesmo momento, e inicie a imagem anterior. O que foi alterado depois do backup se
perde, incluindo temas, aparências de página, agendas e ícones enviados.

Desde a versão 7 do arquivo, os widgets de cada página incluem os do Resumo, e os Resumos personalizados vão por
página no campo opcional `summaryLayouts`. Uma página que só tem os widgets do Resumo sem alterações recebe os widgets e
a organização do arquivo. Uma página já alterada mantém a organização e não ganha uma segunda cópia de um widget do
Resumo que já possui com o mesmo nome e as mesmas opções. Um arquivo pode listar até 500 widgets. Arquivos antigos
continuam sendo importados, com o Resumo padrão nas páginas novas, e uma organização inválida é ignorada com aviso.

A exportação preserva o tamanho largo de widgets de página quando disponível. Arquivos antigos são importados com tamanho normal; versões antigas do Homora ignoram o campo e exibem o widget em tamanho normal.

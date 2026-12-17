# Importação, exportação e backup

Exportação e backup servem a finalidades diferentes. A exportação gera um arquivo portátil com cartões e organização; o backup preserva o banco de dados e deve ser acompanhado das chaves necessárias.

![Configurações de exportação e backup](../../screenshots/settings-backup.png)

## Importar e exportar

Nas configurações, exporte grupos, cartões e ordem em YAML ou JSON. Senhas, tokens, configurações de conexões de integração e IDs internos não são exportados, mas os endereços (cartões e links extras) são copiados exatamente como estão, inclusive parâmetros e fragmentos, e o arquivo pode conter nomes de conexões e widgets: revise-o antes de compartilhar.

A importação aceita formatos do Homora, Homepage e Dashy. Selecione o formato e o arquivo, revise o que será adicionado ou ignorado e confirme. Um arquivo que não seja YAML/JSON válido, ou que não seja uma configuração, mostra um erro no lugar da prévia. Não há substituição ou remoção de itens existentes. A permissão de rede privada, a página de destino e as cópias de runbooks e inventário pertencem ao arquivo em revisão: remover ou trocar o arquivo limpa essas escolhas, e uma resposta atrasada de um arquivo anterior é ignorada. Uma página comporta no máximo 40 widgets (500 no total): a prévia considera o que cada página de destino já tem, os widgets do Resumo que uma página nova recebe e a página escolhida, e lista como ignorado, com o motivo, cada widget que não cabe. O arquivo pode ter até 1 MB de texto, e menos quando tem muitas aspas ou quebras de linha, porque o pedido de importação o envolve em JSON; o Homora recusa um arquivo que não pode ser enviado, e o cartão de exportação avisa antes do download se o arquivo não poderia ser importado de novo. Páginas além do limite de 12 aparecem na prévia como não criadas, com seus grupos e widgets, antes de qualquer gravação. Nomes de páginas e de tipos de link são iguais sem distinguir maiúsculas nem a composição do acento ("Área" e "área"); páginas já gravadas com nomes gêmeos continuam como estão, e uma importação que cita uma delas informa a colisão e não une nada. Um card é o mesmo quando grupo, endereço e nome coincidem: dois cards com o mesmo grupo e endereço continuam dois na exportação e importação, e importar o mesmo arquivo de novo não adiciona nada. Um card do arquivo com o endereço de um card gravado com outro nome, sem par no arquivo, não é adicionado de novo: a prévia avisa que ele provavelmente foi renomeado aqui. O mesmo card repetido no arquivo é adicionado uma vez. A importação grava exatamente esse plano; ao escolher outra página de destino, a prévia é atualizada. Widgets, opções de monitoramento e links Docker desses formatos externos não são importados. O monitoramento em rede privada exige autorização explícita.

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

O banco contém cartões, o conhecimento e os procedimentos com histórico e execuções, conta, sessões e credenciais criptografadas. Guarde também a chave `.key`, o segredo de sessão `.session-secret` ou o valor de `HOMORA_SESSION_SECRET`, e, quando existentes, arquivos como `.proxmox` e `.background` e o diretório `.assets` (as bibliotecas de papéis de parede e de ícones; `pnpm backup` já o copia). O segredo de sessão é necessário para restaurar a verificação em duas etapas. Proteja esses arquivos como protegeria o próprio banco.

Depois de uma queda de energia: o Homora grava no disco em lotes, e não a cada alteração, o que mantém a interface ágil e poupa cartões SD. Se a máquina perder energia ou o sistema operacional travar, os últimos segundos de alterações (um resultado de checagem, uma configuração recém-salva) podem se perder; o banco em si continua íntegro. Reiniciar ou parar só o Homora não perde nada. Os backups protegem contra o resto.

O utilitário cria uma cópia consistente sem sobrescrever um arquivo existente:

```bash
pnpm backup data/homora.sqlite backups/homora.sqlite
```

Para restaurar, pare todos os processos do Homora que usam o banco, preserve o banco atual e restaure para um novo
arquivo junto com as chaves correspondentes. Aponte `HOMORA_DATABASE_PATH` para ele e inicie com
`HOMORA_ALERT_RESTORE_MODE=true` para pausar as entregas externas antes de iniciar os trabalhadores. O Homora não
identifica automaticamente um backup antigo; é necessário ativar esse modo na primeira inicialização.

A pausa persiste entre reinícios. Remova `HOMORA_ALERT_RESTORE_MODE` (ou defina `false`) e reinicie antes de escolher,
para evitar uma nova pausa em uma inicialização posterior. Em **Configurações → Alertas**, revise as quantidades de
entregas e acompanhamentos pendentes e escolha retomar ou descartar o trabalho restaurado. Retomar pode repetir
notificações enviadas depois do backup; descartar cancela o trabalho pendente do backup, inclusive os alertas de capacidade (as quantidades também os listam). Novos alertas são preservados. Nenhuma notificação, alertas de capacidade incluídos, é enviada enquanto a pausa durar.
Durante a pausa, testes de canal e entregas externas não são executados. O `pnpm backup` atual registra a data de
criação; em backups antigos ou externos, a data pode ser desconhecida e deve ser consultada nos seus registros.

No Docker Compose, depois de restaurar o banco e suas chaves com o serviço parado, inicie uma vez com
`HOMORA_ALERT_RESTORE_MODE=true docker compose up -d`, recrie o serviço sem a variável ou com `false` e faça a escolha
na interface. Use a mesma configuração com `compose.release.yml` se esse for o arquivo da instalação. Teste a
restauração antes de depender do backup. O [guia completo em inglês](/user-guide/import-export-backup) contém os
comandos para copiar o banco e as chaves de uma instalação Docker Compose.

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

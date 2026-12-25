# Apps de celular e relógio

O Homora tem dois apps Android pequenos para acompanhar serviços. O relógio e o token de status
são somente leitura; o celular também pode revisar propostas compatíveis quando recebe uma
credencial separada. Eles não estão em nenhuma loja: você mesmo instala os arquivos APK.

| App                              | Mostra                                                       |
| -------------------------------- | ------------------------------------------------------------ |
| Celular (Android)                | Cards que abrem cada serviço, cinco widgets e atalhos        |
| Relógio (Wear OS 3 ou mais novo) | Lista de serviços, dois blocos (tiles) e quatro complicações |

## Antes de começar

- Uma versão do Homora que tenha **Configurações › Celular e relógio**.
- Um endereço **HTTPS** do servidor que o celular e o relógio alcancem, com um certificado em que o Android já confie.
  HTTP puro e certificados autoassinados são recusados. Veja [implantação](deployment.md); um endereço alcançável não
  torna, por si só, uma instalação segura para exposição.

## O que um token de dispositivo lê

Um token lê, sem poder alterar, os nomes dos serviços, o estado (inclusive os lentos), manutenções e incidentes em
andamento, grupos, favoritos, ícones, os **endereços** de cada card e dos links extras e o histórico de cada serviço:
disponibilidade, latência, quando os últimos incidentes começaram e terminaram e as janelas de manutenção sem as
anotações. Com uma fonte configurada, lê também o nome, o estado e a carga dos [hosts](#hosts-e-containers-no-celular) e
os nomes dos containers e máquinas que precisam de atenção. Ele não lê endereços de verificação, configurações de
verificação, detalhes de falha, descrições nem senhas, e um usuário ou senha escrito dentro de um endereço é removido.
Lê também o [resumo da rede](#resumo-da-rede), que só tem contagens e horários.

Todo token recebe isso, inclusive os criados antes de os endereços serem incluídos. Quem tiver um token fica sabendo o
que você executa e onde: se um celular ou relógio for perdido, revogue o token em **Configurações › Celular e relógio**. O
app do relógio mostra nomes, estado, latência e disponibilidade, e nenhum endereço.

## Instalar

Uma [release](https://github.com/JhonatanMedeiros/homora/releases) pode incluir dois arquivos,
`homora-phone-<versão>.apk` (celulares ARM de 64 bits) e `homora-watch-<versão>.apk`. Nas releases sem eles, instale
[compilando os apps](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md) (em inglês).

- **Celular:** baixe o arquivo do celular no próprio aparelho, abra-o e permita a instalação quando o Android pedir.
- **Relógio:** ative a depuração sem fio no relógio e instale o arquivo do relógio a partir de um computador com
  `adb install -r homora-watch-<versão>.apk`.

Para atualizar o celular, abra o Homora e use **Baixar e atualizar** no aviso, ou instale o arquivo novo por cima do
app atual. A conexão é mantida. Uma ferramenta que acompanha releases do GitHub, como o Obtainium, também pode instalar
versões novas. Configure o filtro de APK dela como `homora-phone-.*\.apk`: os dois arquivos têm o mesmo identificador
e a mesma chave, então o Android aceita o arquivo do relógio no celular, onde o app fecha ao primeiro toque. O relógio
continua sendo atualizado a partir de um computador, com `adb install -r`.

O Android confere se o arquivo novo está assinado com a mesma chave do app já instalado e recusa um arquivo assinado
com outra chave. O app não substitui essa conferência. Se você instalou uma compilação própria, ela está assinada com
a sua chave, não com a do projeto, então nem a atualização dentro do app nem o arquivo da release instalam por cima:
desinstale uma vez, do celular e do relógio, e conecte de novo.

Uma vez por dia, enquanto aberto, o app de celular de uma release pergunta ao GitHub qual é a release mais recente.
Quando há uma mais nova com o arquivo do celular, um aviso em **Início** e em **Ajustes › Sobre** oferece **Baixar e
atualizar**. **Dispensar** o esconde em **Início** até a próxima versão. **Ver a release** abre a página da release,
que também é o caminho para instalar o arquivo você mesmo.

O arquivo fica só no cache privado do app. Quando a release traz um resumo SHA-256, o app confere o arquivo antes de
abrir o instalador do Android e apaga o arquivo se o resumo não bater. O Android então pede que você confirme a
instalação. Na primeira vez, ele pode recusar até você permitir **Instalar apps desconhecidos** para o Homora; o aviso
abre esse ajuste. A consulta não envia nada sobre o seu servidor ou serviços, mas o GitHub vê o endereço de rede do
celular, como em qualquer visita. Compilações próprias não consultam, nem o app do relógio.

## Conectar

1. No Homora, abra **Configurações › Celular e relógio**, dê um nome ao aparelho e selecione **Criar token**. O token e o QR
   code dele são mostrados uma única vez. O código só aparece com o Homora aberto por HTTPS.
2. No app do celular, toque em **Ler QR code** e aponte para a tela. Sem o código, digite o endereço do servidor, cole o
   token e selecione **Conectar**.
3. Com o relógio pareado e o app instalado, o celular envia a conexão sozinho. **Enviar ao relógio** envia de novo.
   Também é possível digitar os dois valores no relógio.

O app do celular tem estas seções na parte de baixo: **Início**, **Incidentes**, **Hosts** (só quando o servidor tem
uma fonte deles) e **Ajustes**. Em Ajustes ficam os servidores, **Enviar ao relógio**, o tema, os widgets, os atalhos do
lançador, a privacidade, o histórico offline, as notificações e a versão do app.

**Desconectar** no celular apaga a conexão, o histórico offline, os seus favoritos, escolhas de widgets, atalhos e as
notificações do celular e a conexão do relógio; um relógio fora de alcance recebe isso ao se reconectar ao celular. Para cortar o acesso de um
aparelho perdido, revogue o token em **Configurações › Celular e relógio**.

O QR code contém o endereço do servidor e o token, então trate-o como o token. O leitor é do Google Play Services: o app
não pede permissão de câmera, e o primeiro uso pode levar um instante enquanto o leitor é baixado.

## Revisar propostas de agentes no celular

O celular pode revisar propostas individuais de criação, edição e exclusão de serviços. Ele mostra
os campos atuais e propostos, o autor e o prazo, e pede confirmação antes de aprovar ou rejeitar.
Excluir um serviço também apaga seu histórico de monitoramento e seus links. Propostas com
endereços que tenham credenciais, consulta ou fragmento, lotes, alterações de identidade e outros
tipos devem ser revisados na web. Uma proposta desatualizada, expirada ou já decidida não é
aplicada. Se o resultado for incerto, atualize a proposta antes de decidir novamente.

Conecte primeiro o celular com o token normal de dispositivo. Na interface web, abra
**Configurações › Celular e relógio** por HTTPS, escolha o dispositivo em **Revisão de propostas no
celular** e confirme a concessão. O token separado aparece uma vez, em QR code e texto. No celular,
abra **Configurações › Revisão de propostas** e leia o código ou digite o token. O celular verifica
se o token pertence ao servidor e ao dispositivo escolhidos antes de salvá-lo no armazenamento
seguro. O token nunca é enviado ao relógio. O token de status continua somente leitura, inclusive
quando compartilhado com o relógio.

Quem possui um token de revisão pode decidir propostas compatíveis. O bloqueio de tela não substitui
a autorização no servidor. Se um celular ou token for perdido, revogue o acesso de revisão na web.
O celular também pode revogar e esquecer sua credencial de revisão enquanto estiver conectado. Para
remover ou trocar um servidor pareado, o servidor precisa confirmar a revogação; se estiver
indisponível, reconecte ou revogue o acesso na web. Um servidor antigo não oferece revisão pelo
celular e um celular antigo continua usando as rotas de status somente leitura.

Em **Configurações › Notificações**, ative **Novas propostas** independentemente dos alertas de
serviços e permita as notificações do Android. A primeira consulta bem-sucedida registra as
propostas pendentes existentes sem avisar. Consultas posteriores avisam novas propostas válidas com
texto genérico e apenas identificadores opacos na notificação. O Android agenda verificações com
intervalos de pelo menos 15 minutos e pode atrasá-las; a entrega não é imediata nem exatamente uma
vez. O toque recarrega a proposta antes da decisão. Se ela for de outro servidor, escolha esse
servidor primeiro. Os IDs vistos são locais a cada pareamento; desligar e ligar a opção inicia uma
nova referência. Uma consulta com falha não a atualiza. A reinstalação perde a referência local e
as credenciais.

As exportações portáteis de configuração não contêm credenciais de revisão. Um backup completo do
banco contém seus hashes: restaurar um backup antigo pode restaurar acesso revogado depois dele.
Revise e revogue as credenciais afetadas após uma restauração.

## Mais de um servidor

Em **Ajustes › Servidores**, **Adicionar servidor** conecta outro Homora, até cinco, das mesmas formas que o primeiro.
Toque em um servidor para usá-lo e dê um nome a ele no campo abaixo; sem nome, ele aparece pelo endereço. O app, os
widgets, as notificações e o relógio seguem o servidor **em uso**: não há uma escolha separada para os widgets ou o
relógio.

Cada servidor guarda o próprio token, favoritos, escolhas de widgets e atalhos no celular; voltar a ele os traz de
volta. Trocar remove as notificações mostradas, cria um novo ponto de partida para as próximas e apaga o histórico
offline do servidor que você deixou. Um widget nunca configurado para o novo servidor mostra todos os serviços, e o de um serviço pede uma
escolha.
Só o servidor em uso é verificado. Os favoritos do próprio relógio recomeçam quando ele recebe outro servidor. **Remover
este servidor** apaga o que está em uso e passa para o próximo. Adicionar um endereço já salvo com **outro token** conta
como um servidor novo: favoritos, escolhas de widgets e atalhos recomeçam.

## Serviços no celular

A seção **Início** abre com um resumo: uma janela acesa para cada serviço no ar, uma vazia e riscada para cada serviço
fora do ar, uma âmbar para cada serviço lento e uma tracejada quando o estado é desconhecido. Abaixo vêm os serviços
que precisam de atenção, os mais graves primeiro, e os seus favoritos em ícones grandes. Depois vêm todos os serviços,
nos mesmos grupos da web, em lista; o botão ao lado dos filtros troca para cards em grade e volta, e o celular lembra a
escolha. A aba **Incidentes** mostra quantos serviços estão fora do ar.

- **Abrir um serviço:** toque na seta da linha ou do card. Ele abre no navegador do celular, usando o endereço do card, que o
  celular precisa alcançar (para um endereço local, pela rede de casa ou por uma VPN). Só endereços `http` e `https`
  abrem.
- **Encontrar:** busque pelo nome ou filtre por **Precisa de atenção** (fora do ar, desconhecido, em manutenção ou
  degradado) e **Favoritos**.
- **Detalhes:** toque em um serviço para ver disponibilidade, latência e as últimas quedas em 24 horas, 7 dias ou
  30 dias, os outros endereços e um botão que abre o serviço. Períodos sem verificações aparecem sem dados, nunca
  como saudáveis.
- **Favoritos:** toque na estrela nos detalhes de um serviço. Até você mudar algum, os favoritos são os serviços
  fixados na web. Eles ficam neste celular e não mudam nada no servidor.
- **Ícones:** logos e ícones embutidos vêm com o app, e emoji e texto são desenhados como estão. Um endereço de imagem
  só é carregado quando está no seu servidor Homora; caso contrário aparece a primeira letra, para que nenhum outro
  site descubra o que você executa. Ícones [enviados ao Homora](appearance.md#biblioteca-de-ícones) não são enviados ao aparelho; aparece a primeira letra.

Com um servidor Homora mais antigo, o celular mostra somente nomes e estado; com um que envia cards mas não o
histórico, os detalhes avisam que o servidor precisa ser atualizado.

Uma instalação muito grande pode ter mais serviços do que um aparelho aceita em uma resposta (cerca de 1 MB). O servidor
envia então primeiro os serviços que precisam de atenção, quantos couberem, e informa que a lista é parcial. O celular
e o relógio mostram "Mostrando N de M serviços", e o resumo continua contando todos. O restante está na web.

## Hosts e containers no celular

A seção **Hosts** aparece quando o servidor tem uma [conexão com o Proxmox](integrations-and-widgets.md) ou o
[estado dos containers Docker](docker-discovery.md#estado-dos-containers) ligado. Ela mostra processador, memória e
disco de cada host, destacando uso de 90% ou mais, e os containers e máquinas que precisam de atenção: containers
Docker sem saúde, reiniciando ou mortos, e uma máquina virtual ou container LXC parado em que um card diz rodar. Uma
fonte que não pode ser lida ou está antiga é citada, e nada é presumido sobre ela. Nada pode ser iniciado, parado ou
reiniciado.

## Serviços no relógio

O relógio abre com um anel em volta do número de serviços no ar: um segmento grosso para cada serviço no ar (âmbar
quando lento), um fino para cada um fora do ar ou em manutenção e um tracejado quando o estado é desconhecido. A lista
começa por **Atenção**: primeiro os serviços fora do ar, depois os lentos, depois os sem estado. Em seguida vêm os
favoritos e os grupos da web; um serviço em manutenção fica no grupo dele. Toque em um serviço para ver o estado, a latência e a
disponibilidade das últimas 24 horas. **Abrir no celular** mostra o mesmo serviço no Homora do celular conectado; o
celular precisa ter o app, e somente o número do serviço e um identificador da conexão são enviados. **Favoritar** muda apenas o relógio: até você
mudar algum nele, os favoritos são os serviços fixados na web. Deslize para a direita para voltar à lista.

## Resumo da rede

Se você marcar sondas como [referências de conectividade](services-and-monitoring.md#quando-o-próprio-homora-fica-offline), o celular, um widget e um bloco
do relógio mostram se elas respondem, somadas em **Externa** (um endereço público) e **Local** (um endereço da sua
rede):

| Estado       | Significado                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------ |
| Respondendo  | Toda referência fora de manutenção responde                                                      |
| Atenção      | Algumas falham ou respondem devagar                                                              |
| Sem resposta | Todas as referências daquele tipo falham                                                         |
| Manutenção   | Todas estão em uma janela de manutenção                                                          |
| Desconhecido | Falta uma resposta atual e nenhuma falha é conhecida; **Checagem antiga** quando há uma atrasada |

O aparelho recebe quantas referências existem, quantas respondem e quando foram verificadas: nenhum nome de sonda,
endereço, IP ou MAC, e nada do inventário nem de clientes da rede. Por isso não há nada para o modo discreto esconder.
Uma referência sem resposta não prova que a operadora caiu.

- **Celular:** **Início** mostra o resumo quando há uma referência marcada; toque nele para o detalhe, com o horário da
  última verificação e desde quando um tipo está sem resposta. Uma resposta salva aparece como **Dados antigos**, sem dizer quantas respondem.
- **Widget:** adicione **Rede do Homora**. Ele abre o detalhe, não mostra estado quando os dados têm mais de uma hora ou
  o servidor não pode ser acessado e não tem o que configurar.
- **Relógio:** adicione o bloco **Rede do Homora**. Ele não mostra estado com dados de mais de 20 minutos ou depois de
  uma leitura com falha. Toque nele, ou em **Rede** no app do relógio, para o detalhe, que também não mostra a contagem de uma resposta salva.

Um servidor sem esse resumo deixa o **Início** do celular como antes; o widget, o bloco e o detalhe pedem para
atualizar o servidor. Apps anteriores ao resumo continuam funcionando com um servidor novo e o ignoram.

## Incidentes e manutenções

A seção **Incidentes** mostra primeiro as quedas em andamento, a manutenção em curso e a programada e as quedas
encerradas dos últimos 30 dias, por dia (até 100). Toque em uma entrada para abrir o serviço. Quando o servidor não pode
ser acessado, a seção avisa em vez de mostrar uma lista vazia. Programar e encerrar manutenções continua na web.

## Notificações no celular

Em **Ajustes › Notificações** escolha **Todos os serviços** ou **Só os favoritos** e permita as notificações quando o
Android pedir. Elas ficam desligadas até você fazer isso. O celular então avisa quando um serviço sai do ar e quando
volta; tocar na notificação abre o serviço. Mais de quatro mudanças de uma vez chegam em uma única notificação.

O celular só sabe o que a verificação em segundo plano encontra. O Android permite essa verificação a cada 15 minutos,
aproximadamente, e pode atrasá-la bem mais para economizar bateria, e uma queda curta entre duas verificações passa
despercebida. Não dependa dela para alertas urgentes: para esses, use os
[canais de notificação](notifications-and-status-page.md) do servidor, como ntfy ou Telegram.

Nada é avisado sobre o que já estava fora do ar quando você ligou as notificações, sobre o que você viu com o app
aberto, sobre estados lento ou desconhecido, nem sobre serviços em manutenção. Um relógio pareado com o celular
costuma mostrar as mesmas notificações, conforme os ajustes dele. Elas contêm nomes de serviços, que o Android pode
mostrar na tela bloqueada conforme os seus ajustes.

## Tema

Em **Ajustes › Aparência** o app do celular pode seguir o tema do **Sistema** ou ficar **Claro** ou **Escuro**. Os
widgets usam a mesma escolha. Com **Sistema**, um widget pode manter as cores anteriores até a próxima atualização. O
app do relógio é sempre escuro.

## Widgets

Mantenha o dedo na tela inicial do celular, abra Widgets, escolha Homora e um deles:

| Widget            | Mostra                                        |
| ----------------- | --------------------------------------------- |
| Lista de serviços | Os serviços com o estado de cada um           |
| Resumo            | Quantos estão no ar e qual precisa de atenção |
| Compacto          | A contagem em uma única célula                |
| Um serviço        | O estado de um serviço                        |
| Rede              | O [resumo da rede](#resumo-da-rede)           |

Cada widget colocado, menos o de **Rede**, tem a própria escolha: **todos os serviços**, **favoritos**, **um grupo** ou **serviços
escolhidos** e, em **Um serviço**, qual deles. Escolha ao adicionar o widget, depois pelo menu de toque longo quando o
lançador oferecer, ou em **Ajustes › Widgets**. Mantenha o dedo sobre um widget para redimensioná-lo; tamanhos menores
mostram menos.

O botão de atualizar consulta o servidor sem abrir o app; o Android pode atrasá-lo, principalmente antes do Android 12.
Tocar em um serviço abre os detalhes, e tocar em outro ponto abre o app. Quando o servidor não pode ser acessado, o
widget avisa e mostra o horário dos últimos dados, em vez de apresentar números antigos como atuais. Widgets colocados
por uma versão anterior continuam no lugar e mantêm a escolha que compartilhavam.

## Atalhos

Mantenha o dedo no ícone do Homora para abrir direto **Favoritos**, **Incidentes** ou um serviço. Em **Ajustes › Atalhos
do lançador** escolha e ordene os atalhos, ou adicione um à tela inicial. Cada servidor tem o próprio conjunto. Os quatro
primeiros são publicados, e alguns lançadores mostram menos. Um atalho fixado na tela inicial fica desativado enquanto o
servidor dele não está em uso, ou depois que o serviço deixa de existir.

## Privacidade

**Ajustes › Privacidade › Modo discreto** troca os nomes de serviços e grupos por números nos widgets, atalhos,
notificações e no mostrador e bloco do relógio. Estado e contagens continuam. As telas que você abre no app mantêm os
nomes. O app do relógio também tem **Ocultar nomes no mostrador**, para um relógio usado sozinho; os nomes ficam ocultos
enquanto o celular ou o relógio pedir. Uma notificação já visível é removida quando você liga o modo.

## Histórico offline

Para você consultar mesmo sem alcançar o servidor, o celular guarda o último status, a linha do tempo de incidentes e a
disponibilidade (24 horas e 7 dias) **dos serviços que você abriu**. Nada é baixado só para preenchê-lo.

- Apenas do servidor em uso, por **no máximo 7 dias** e no máximo **1 MB**; os detalhes e incidentes mais antigos saem
  primeiro. O período de 30 dias não é salvo.
- Os dados salvos aparecem com o horário em que foram lidos, marcados como o que valia naquele momento, e nunca geram
  notificação.
- São apagados quando você troca ou remove um servidor, quando o token é recusado e em **Apagar histórico salvo**.
  **Não guardar** em **Ajustes › Histórico offline** apaga e para de salvar.

Ficam nos arquivos privados do app, fora do backup do Android e sem o token. Desinstalar o app remove tudo.

## Bloco e complicações no relógio

- **Bloco:** no relógio, adicione um bloco e escolha Homora. Abaixo do número de serviços no ar ele diz qual é o
  principal problema e desde quando, e conta os outros fora do ar.
- **Complicações:** edite o mostrador, escolha um espaço e selecione uma do Homora. O mostrador define quais espaços e
  formatos existem e pode cortar textos longos.

| Complicação         | Mostra                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| Serviços fora do ar | Quantos estão fora do ar e, quando há espaço, o principal problema                              |
| Serviços no ar      | No ar em relação ao total; o formato longo também conta desconhecidos e em manutenção           |
| Serviços lentos     | Quantos respondem devagar; um traço quando não se sabe, por exemplo com um servidor mais antigo |
| Serviço favorito    | O estado do favorito escolhido para aquele espaço: ok, lento, fora, ? (desconhecido) ou manut.  |

Em **Serviço favorito**, escolha o favorito ao adicionar; dois espaços podem acompanhar dois serviços. Se o servidor
deixar de listá-lo, ou o relógio passar a um servidor sem escolha, o espaço pede uma nova escolha e nunca mostra outro
serviço no lugar. Tocar em uma complicação abre o app, no serviço quando é um favorito.

O principal problema é um serviço fora do ar antes de um lento, um favorito do relógio antes dos demais e, por fim, a
queda mais longa. Serviços em manutenção nunca são citados.

## Atualidade dos dados

Os apps atualizam a cada 30 segundos enquanto abertos. O celular mostra os dados salvos, com o horário, quando não
consegue acessar o servidor. Os widgets são atualizados em segundo plano a cada 15 minutos, aproximadamente, e o Android
pode atrasar isso para economizar bateria; por isso cada widget mostra o horário dos dados. O bloco e as complicações
consultam o servidor quando o sistema os redesenha, no máximo a cada 15 minutos aproximadamente, e não mostram números
com mais de 20 minutos: aparece um traço, que não significa queda. Para alertas imediatos, use os
[canais de notificação](notifications-and-status-page.md) do servidor.

## Problemas

| Mensagem                            | O que verificar                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| O servidor recusou este token       | O token foi revogado ou copiado incompleto. Crie outro.                                         |
| Não foi possível acessar o servidor | Endereço, rede ou VPN e certificado. Abra o endereço no navegador do celular.                   |
| Só o Início carrega                 | Um proxy que pede login deixa passar só alguns caminhos. Veja abaixo.                           |
| Resposta inesperada                 | O endereço aponta para outro lugar, ou o servidor é mais antigo que o app.                      |
| Falha ao enviar ao relógio          | Relógio pareado e conectado, app instalado nele, ambos da mesma release ou chave de assinatura. |

Atrás de um proxy que pede o próprio login, como o Cloudflare Access, libere todos os caminhos em `/api/device/`, não
só `/api/device/status`: incidentes, hosts e detalhes de serviço usam caminhos próprios. O app recusa um redirecionamento
para uma página de login, para que o token nunca vá para outro lugar, e informa que não foi possível acessar o servidor.
O Homora continua exigindo o token do dispositivo nesses caminhos. Não libere todo o `/api/`, que atende a sessão da
web. Para conferir, peça cada caminho sem token: o Homora responde 401, e um redirecionamento ou outro código vem do
proxy.

```sh
for p in status incidents hosts; do curl -s -o /dev/null -w "$p %{http_code}\n" "https://homora.example.com/api/device/$p"; done
```

Para compilar e instalar os apps, siga o
[`clients/README.md`](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md) (em inglês).

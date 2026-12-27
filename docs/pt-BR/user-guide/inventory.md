---
description: 'Registre equipamentos e peças, monte racks, planeje endereços, estime energia, desenhe diagramas e imprima etiquetas.'
---

# Inventário físico

O **Inventário** registra os equipamentos e peças que você possui: o que são, onde estão, o que há dentro deles e o que
precisa de atenção. Ele funciona sozinho. Não exige integração, Proxmox nem agente de IA, e nada nele altera sua rede ou
seu hardware.

Nada é criado a partir dos seus serviços ou hosts. A lista começa vazia.

![Registros do inventário](../../screenshots/inventory.png)

## Registros e categorias

Selecione **Adicionar item**. Só nome e categoria são obrigatórios. O resto é opcional: fabricante, modelo, número de
série, etiqueta patrimonial, fornecedor, data e valor da compra, garantia, local, anotações e especificações.

- Valor vazio significa desconhecido; `0` significa que foi de graça.
- O Homora avisa quando outro registro tem o mesmo número de série, etiqueta, ou nome e modelo. Ele nunca une registros.
- **Duplicar** copia categoria, fabricante, modelo e especificações, não o que identifica uma unidade.
- As categorias iniciais são servidor, mini PC, NAS, equipamento de rede e nobreak para equipamentos, e disco, memória e
  placa de expansão para peças. Você pode criar categorias com campos próprios. Uma categoria só é excluída quando nada a
  usa.

A lista busca por nome, fabricante, modelo, etiqueta e número de série, e filtra por tipo, instalação, garantia, revisão
de manutenção, vínculo de monitoramento e arquivamento.

## Peças instaladas e manutenção

Em um item, **Instalar peça** move uma peça disponível para ele na data escolhida. **Substituir** coloca a peça reserva
no slot da antiga e devolve a antiga ao estoque, e **Mover** leva a peça para outro item. Os dois registros mantêm o
histórico de instalação.

**Registrar intervenção** grava o que foi feito, em que data e quais peças foram trocadas. **Agendar revisão** define a
próxima. O Homora lista as revisões próximas e atrasadas no Inventário, mas não envia lembretes.

## Arquivar, aposentar e excluir

- **Aposentar** mantém o item na lista como fora de uso.
- **Arquivar** tira o item das listas e preserva o histórico. As unidades de rack, a posição dentro de outro item e os
  endereços IP são liberados, os vínculos de [topologia](#topologia) são encerrados e as leituras de fontes de rede
  vinculadas a ele são desvinculadas, como a confirmação mostra. As peças instaladas nele continuam nele. **Restaurar**
  oferece retomar o que ainda estiver livre; nada é retomado sozinho, e os vínculos encerrados não são oferecidos de
  volta. As leituras desvinculadas não são vinculadas de novo: faça isso no dispositivo depois de restaurar.
- **Excluir permanentemente** não tem volta. Antes é preciso remover as peças instaladas. Históricos que citavam o item
  mantêm o nome sem link, diagramas o mostram como ausente e as etiquetas impressas deixam de funcionar.

## Locais e racks

![Um rack e o que está montado nele](../../screenshots/inventory-rack.png)

**Locais** são lugares aninhados, como casa, escritório ou armário, com até oito níveis, mostrados em árvore com os racks e
itens de cada local. Escolha um local para editar, excluir ou listar o que há nele. Pelo teclado, as setas para cima e
para baixo movem, a direita abre ou entra em um ramo, a esquerda fecha ou volta ao pai, Home e End saltam e Enter
seleciona. **Racks** têm de 1 a 100 unidades. Posicione o
equipamento pelo número da unidade, arraste-o, ou foque a alça e use as setas. O Homora recusa posições sobrepostas e
mostra os trechos livres e o maior espaço contínuo. Um equipamento não precisa de rack.

## Monitoramento e sugestões

Em um item, **Vincular monitores** associa serviços e sondas a ele. Um deles pode indicar a disponibilidade. Um
serviço fora do ar não significa, sozinho, que o hardware falhou, e uma leitura antiga aparece como desatualizada. A associação também aparece do outro lado: a página do serviço e a lista
de **Sondas** mostram o equipamento.

**Sugestões** lê suas conexões Proxmox e Beszel, quando existem. Nada é salvo até você confirmar, e adicionar algo exige
confirmar que é um equipamento físico: uma máquina virtual ou um sistema monitorado não prova que há hardware. Uma
sugestão nunca sobrescreve o que você digitou sem você marcar o valor.

Limitações: algo que a fonte deixou de listar aparece enquanto as sugestões são lidas, mas nenhum estado "ausente" é
salvo. A validação usou dados sintéticos, não instalações reais de Proxmox ou Beszel.

## Plano de endereços

**Rede** registra contextos, VLANs, sub-redes IPv4 e IPv6 e endereços reservados ou atribuídos. Um endereço é único
dentro do seu contexto, então a mesma faixa pode existir em dois contextos. É um registro do seu plano: o Homora não
sonda endereços, não configura DHCP e não muda monitores. Uma faixa sem registros não prova que está livre.

## Dispositivos de rede

**Rede → Dispositivos** (`/network/devices`) lista os celulares, computadores e outras coisas da sua rede. Funciona sem
nenhuma integração: você cadastra cada um à mão ou parte de um equipamento que já está no inventário e ainda não é
dispositivo. Um dispositivo é um registro do inventário com um perfil de rede, então nome, anotações, serviços,
monitores e endereços planejados são os mesmos que o inventário mostra, nunca uma segunda cópia.

![Dispositivos da rede, com onde cada um se conecta, o sinal e o tráfego](../../screenshots/network-devices.png)

Um dispositivo pode ter um ícone do conjunto incluído, tags, um tipo de conexão (cabo, Wi-Fi ou virtual), endereços MAC
e um **host**. O host é algo que você confirma; o Homora nunca adivinha. Um host arquivado depois continua no
dispositivo, e editar o dispositivo o mantém. Abra um dispositivo para ver sua ficha.

**Tipo e desenho.** Em **Tipo**, no formulário do dispositivo, você pode dizer o que aquilo é: roteador, switch, ponto
de acesso, servidor, mini PC, NAS, nobreak, computador de mesa, notebook, celular, tablet, relógio, TV, caixa de som,
videogame, câmera, campainha, impressora, tomada inteligente, termostato ou robô aspirador. Todas as telas de **Rede**
o desenham assim. Um ícone que você escolheu vem primeiro; depois o tipo que você informou; depois o que o cadastro já
diz, que é um ponto de acesso identificado na [Topologia](#topologia) ou a categoria **Servidor**, **Mini PC**, **NAS**
ou **Nobreak**; fora isso, um desenho neutro. O Homora nunca adivinha o tipo por nome ou fabricante, e a categoria
**Equipamento de rede** não define nenhum, porque todo dispositivo novo começa nela. Um cliente sem cadastro vinculado
também recebe o desenho neutro.

Busque por nome, tag, endereço, MAC ou host. Os filtros rápidos **Todos**, **Online**, **Wi-Fi**, **Cabo** e
**Atenção** mostram quantos dispositivos cada um reúne; **Mais filtros** tem estado, tipo de conexão e fonte. Um
dispositivo precisa de **Atenção** quando não responde, tem uma diferença para revisar ou informa sinal de -70 dBm ou
pior.

A tabela mostra onde cada dispositivo está conectado, o sinal, a taxa média, a última hora e o volume das últimas 24
horas. A última hora são doze blocos de cinco minutos, recebido acima da linha e enviado abaixo; um bloco que ninguém
mediu fica vazio, o que não é zero. No celular ficam o dispositivo, a taxa e o volume de 24 horas. **—** significa que
nenhuma fonte informa o valor, o que não é zero. As taxas são médias de um bloco de cinco minutos, não são ao vivo;
uma taxa pequena demais para duas casas aparece como **<0,01**, e **0** é só o zero medido.
Quando dois clientes vinculados a um dispositivo são medidos no mesmo bloco, como um notebook no cabo e no Wi-Fi, as
taxas são somadas; por isso um bloco em que ele só passou de um para o outro pode marcar mais do que foi. Taxa e volume
exigem a coleta individual e uma fonte que conte por cliente, e incluem o tráfego local.

Botão direito, toque longo ou a tecla de menu (ou Shift+F10) numa linha oferece **Abrir ficha**, **Ver no mapa**,
**Copiar endereço** e **Editar dispositivo**. Tudo isso também está na página do dispositivo ou no mapa da topologia.

| Estado           | Em que se baseia                                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Online**       | Uma fonte conectada informa agora que ele está presente, sua verificação de disponibilidade responde, ou um controlador informa como conectado o ponto de acesso que você disse que ele é.            |
| **Sem resposta** | A verificação de disponibilidade não responde e nenhuma fonte diz que ele está lá, ou um controlador informa o ponto de acesso dele como desconectado e nada mais o vê.                               |
| **Dado vencido** | A última evidência não vale mais. Isso não significa que o dispositivo está desligado.                                                                                                                |
| **Desconhecido** | Nada mostra se está ligado: nada o observa, uma fonte apenas o lista (um lease de endereço, por exemplo) ou teve a coleta desligada, ou o que diz que ele está lá e o que diz que não está discordam. |

**Pontos de acesso.** Um controlador informa os pontos de acesso dele, não qual cadastro seu é cada um. Depois que
você diz isso na [Topologia](#topologia), em **Qual dispositivo é?**, o cadastro fica **Online** ou **Sem resposta**
conforme o controlador informa, e a lista mostra **segundo** e o nome da conexão. Isso exige a coleta individual
ligada. Uma leitura vencida, com falha ou que não lista o ponto de acesso não diz nada, e o cadastro volta ao que mais
se sabe dele. Se o controlador o informa como desconectado enquanto uma fonte ou a verificação de disponibilidade ainda
o vê, o estado é **Desconhecido** e a diferença aparece para você revisar.

Registros nunca são unidos nem vinculados porque um endereço, um nome ou um MAC coincide. O mesmo endereço em duas redes
pertence a dois dispositivos, um dispositivo mantém as anotações quando o endereço muda, e um MAC privado ou aleatório é
marcado como algo que pode mudar. As diferenças aparecem na ficha, em **Revise estas diferenças**, para você decidir.

**Fontes.** Você não precisa de nenhuma. Uma conexão TP-Link Omada pode informar clientes individuais, por cabo e Wi-Fi,
mas só depois que você ligar a coleta naquela conexão; ela vem desligada, e editar a conexão a desliga de novo. A partir
daí o Homora lê a lista de clientes cerca de uma vez por minuto e guarda endereços, endereços MAC, nomes de host e, para
clientes Wi-Fi, o ponto de acesso, a banda e o sinal. Você pode desligar e apagar o que foi coletado quando quiser.
Dispositivos, anotações e serviços ficam. Itens vistos por uma fonte não são vinculados até você dizer qual dispositivo
são. Itens sem vínculo (no máximo 500 por conexão) e leituras substituídas são descartados após 24 horas. A leitura mais
recente de um dispositivo vinculado fica até você apagá-la, desvinculá-la, arquivar o dispositivo ou remover a conexão.
Uma leitura desvinculada, por você ou pelo arquivamento, volta à lista de espera por mais 24 horas, por mais antiga que
seja.

Uma conexão OpenWrt também pode, com o mesmo consentimento. Ela informa as estações Wi-Fi dos próprios rádios e as
concessões DHCP. Uma concessão sem estação fica como **Listado, sem presença confirmada**, e como o OpenWrt não diz quais
aparelhos com cabo estão conectados, essa contagem é desconhecida, e não zero.

Uma conexão MikroTik também pode, com o mesmo consentimento. Ela lista as estações Wi-Fi dos menus
`wifi` e `wireless`, inclusive quando a tabela `wifi` vem vazia. Uma estação vista nos dois entra
uma vez só. Uma concessão DHCP não prova presença e não
cria um cliente: só completa o nome e o endereço de uma estação já vista. Os clientes com fio não
são observados, então essa contagem fica desconhecida. Os contadores das interfaces são o que o
roteador recebeu e enviou, e alimentam o histórico de tráfego que o Homora já guarda, porque qualquer
integração que informa contadores é uma fonte de tráfego. Num CHR 7.25.3 virtual, sem rádio, a tabela
Wi-Fi estava vazia, o cliente DHCP não apareceu como dispositivo, e os contadores das interfaces
bateram com o roteador.

Um console UniFi também pode, com o mesmo consentimento. Ele lista os clientes conectados pela API
local oficial. O ponto de acesso de um cliente Wi-Fi é o equipamento do uplink quando esse
equipamento é um ponto de acesso. Clientes VPN e Teleport não são tratados como cabo nem como
Wi-Fi. A API oficial não traz banda, sinal, bytes por cliente nem contadores de interface. Com
**Leituras não documentadas** ligadas, desligadas por padrão, uma estação unida pelo MAC pode
acrescentar banda e sinal, e a página de tráfego pode ler os contadores WAN. Os bytes por cliente
continuam desconhecidos. Num UniFi OS Server 6.0.24 virtual com Network 10.6.109 e sem aparelhos
adotados (2026-12-26), as listas oficiais e os caminhos opcionais vieram vazios. Sinal, banda e
contadores não apareceram. Não houve hardware.

Uma conexão OPNsense pode listar vizinhos ARP e NDP com o mesmo consentimento. Isso foi conferido
num firewall OPNsense 26.7 virtual em 2026-12-26, sem hardware. Um vizinho não é
presença: o Homora não distingue cabo de Wi-Fi, então essas contagens ficam desconhecidas, e não
zero. Não há banda nem sinal. **Ler concessões DHCP** fica desligado até você ligar. Os privilégios
Services: DHCP: Kea(v4) e Kea(v6) do OPNsense também permitem alterar o DHCP, apagar concessões e
controlar o serviço. O Homora só lê concessões, e só enquanto isso está ligado e a coleta foi
consentida. Uma concessão também não é presença. Veja a
[referência do OPNsense](/integrations#opnsense).

**Portas do roteador.** **Rede → Visão geral** lista, para uma conexão OpenWrt, as portas que o sistema dela declara:
o nome de cada uma e **Com link** (com a velocidade, quando o driver informa), **Sem link**, **Porta desativada; cabo
desconhecido** ou **Sem leitura**. **Sem link** não quer dizer porta livre: o cabo pode estar ligado a um aparelho
desligado. **WAN** e **LAN** vêm da configuração em uso, e uma porta cujo papel não se sabe com certeza fica sem os
dois, como num roteador usado como ponto de acesso. A lista segue a ordem dos nomes e não mostra onde cada porta fica na
caixa. Não exige consentimento, porque nada diz sobre quem está conectado, e não é guardada. Exige uma permissão que as
listas de acesso escritas para versões anteriores não têm. A permissão é opcional: o que ela lê também pode conter a
senha de Wi-Fi de fábrica do roteador, que o Homora descarta, mas o login consegue ler; veja a
[referência do OpenWrt](/integrations#openwrt). Roteadores com switch swconfig e controladores Omada não mostram
portas. A lista foi conferida num roteador x86 virtual, nunca em um roteador físico.

**Wi-Fi.** **Rede → Wi-Fi** (`/network/wifi`) mostra, para cada conexão com a coleta ligada, os clientes Wi-Fi, os
pontos de acesso, os sinais fracos e, no Omada, os alertas não resolvidos do controlador nas últimas 24 horas. Cada ponto
de acesso traz os clientes por banda e por sinal, cada um desenhado como o cadastro diz: **bom** acima de -60 dBm, **regular** de -60 a -69, **fraco** em
-70 dBm ou pior. Um cliente cujo sinal a fonte informa só em porcentagem, ou não informa, não entra em nenhum dos três.
Um ponto de acesso que não está conectado e não lista ninguém mostra `—`, e não zero. Abaixo ficam o que cada conexão
informa sobre os equipamentos e o botão que liga ou desliga a coleta. Um cliente que não está na última leitura não
aparece, e o Homora não supõe se ele mudou de ponto, saiu ou se desconectou. Quando a leitura está incompleta, velha ou
falhou, a tela informa: contagens que podem estar abaixo do real são marcadas com `≥`, e `—` significa que a fonte não
deu uma resposta utilizável, o que não é zero.

![Clientes, bandas e sinal do Wi-Fi por ponto de acesso](../../screenshots/network-wifi.png)

Os campos dependem da versão do Controller e do que a credencial pode ver. Consulte a
[referência do Omada em inglês](/integrations#tp-link-omada-controller), a
[do OpenWrt](/integrations#openwrt), a [do MikroTik](/integrations#mikrotik), a [da UniFi](/integrations#unifi-network)
e a [do OPNsense](/integrations#opnsense), que também listam o que não foi verificado em equipamento real.

O consentimento individual cobre também quanto cada cliente trafegou, quando a fonte conta isso
(veja [Tráfego](#trafego)). Uma conexão que já estava com a coleta ligada antes disso existir não é
perguntada de novo: ela passa a guardar esses volumes depois da atualização. Desligue a coleta nessa
conexão se não quiser.

**Remover.** Um dispositivo cadastrado aqui é excluído por inteiro, com suas anotações. Um equipamento que já estava no
inventário perde só o perfil de rede e as leituras. Serviços e monitores ficam nos dois casos.

## Tráfego

**Rede → Tráfego** (`/network/traffic`) mostra quanto cada interface do seu roteador recebeu e enviou
ao longo do tempo. Exige uma conexão [OpenWrt](/integrations#openwrt),
[MikroTik](/integrations#mikrotik) ou [OPNsense](/integrations#opnsense), ou uma conexão UniFi com
**Leituras não documentadas** ligadas. As outras conexões não informam contadores de interface. A
API oficial da UniFi não os publica; a leitura opcional usa caminhos que a Ubiquiti não documenta e
pode parar depois de uma atualização.

![Um dia de tráfego na interface de internet de um roteador](../../screenshots/network-traffic.png)

O registro fica **desligado** até você ligá-lo em uma conexão. A partir daí o Homora lê os contadores
de bytes cerca de uma vez por minuto e guarda totais por minuto por 24 horas, a cada 5 minutos por 7
dias e por hora por 90 dias. Nenhum cliente é identificado. Parar mantém o que foi registrado até
expirar; **Apagar histórico** remove na hora. Excluir a conexão também remove.

Editar uma conexão **não** apaga o histórico de tráfego dela. Se você apontá-la para outro roteador,
ou outro roteador assumir o mesmo endereço, os dois aparecem no mesmo gráfico e nos mesmos totais,
sem nada marcando onde um termina. Use **Apagar histórico** se não quiser os dois juntos.

- Acima do gráfico ficam as taxas do último minuto medido na última hora, com o horário, o que o
  período recebeu e enviou e quanto do período foi medido, com o número e a duração dos trechos que
  não foram. No gráfico, o recebido fica acima do eixo e o enviado abaixo, cada barra é a média de um
  passo (de um minuto a 12 horas, conforme o período) e uma faixa sombreada não foi medida.
  **Mostrar as taxas em tabela** traz os mesmos valores.
- Escolha a interface e o período: 1 hora, 24 horas, 7, 30 ou 90 dias. A interface WAN vem
  selecionada: nela, recebido é download e enviado é upload. Interfaces que dividem um dispositivo,
  como `wan` e `wan6`, são uma entrada só, porque contam os mesmos bytes.
- As taxas são médias em Mbps sobre o tempo de fato medido; os totais são em bytes. Não são um teste
  de velocidade.
- Uma reinicialização, outro roteador respondendo no mesmo endereço, um contador que recomeçou, um
  dispositivo trocado ou mais de dois minutos e meio entre leituras não soma nada. Esse tempo é desconhecido, e não zero: a parte medida o deixa de fora, e um passo sem nenhuma medição fica sombreado no gráfico.
- Uma fonte nunca é somada a outra.

**Maiores consumidores** lista, por conexão, os clientes que mais trafegaram na última hora ou nas
últimas 24 horas. Exige a coleta individual ligada naquela conexão e uma fonte que conte por cliente:
o OpenWrt ou o MikroTik para as suas estações Wi-Fi, ou um Controller Omada 6.2 ou mais recente. As
conexões UniFi e OPNsense não dão ao Homora os bytes por cliente. Os números incluem
o tráfego dentro da sua rede, portanto não são o consumo de internet. São guardados por 24 horas.
Desligar a coleta ou editar a conexão os remove, e um backup feito com `bun run backup` não os leva.

**Internet.** **Rede → Internet** mostra um cartão para cada
[referência de conectividade](services-and-monitoring.md#quando-o-proprio-homora-fica-offline), as externas primeiro, com
o que ela responde agora e uma barra para cada meia hora das últimas 24. Uma barra cinza não teve verificação com
resultado, o que não é uma resposta. As barras podem ser lidas com o ponteiro ou com as setas do teclado.

**Testes de velocidade.** A mesma aba lê o histórico guardado pelo seu Speedtest Tracker, de 7, 30 ou 90 dias ou tudo,
até os 10.000 testes mais recentes. Ela mostra download, upload e ping do último teste concluído, cada um com a mediana
do período, quando o último teste rodou, velocidade (Mbps) e latência (ms) em gráficos separados e a lista dos testes. A
mediana é calculada sobre todos os testes concluídos do período; acima de 200 testes o Homora não lê todos, não informa
mediana e desenha só a página listada. O Homora lê o histórico quando você abre a página e não o guarda. Um teste que
falhou não mostra valores.

## Eventos e incidentes

**Rede → Eventos** reúne em uma lista, do mais recente ao mais antigo, o que as suas fontes de rede
viram mudar e o que o monitoramento do Homora registrou. Cada entrada diz de onde veio. Funciona sem
nenhuma integração e, nesse caso, lista apenas os incidentes.

![O último dia de dispositivos entrando e saindo](../../screenshots/network-events.png)

- **Presença**: um cliente se conectou ou não aparece mais na lista de conectados. Exige uma conexão
  Omada, OpenWrt, MikroTik ou UniFi com a coleta individual ligada.
- **Trocas de Wi-Fi**: um cliente passou de um ponto de acesso para outro.
- **Falhas**: um ponto de acesso que o controlador informa como fora do ar,
  incidentes dos seus serviços e verificações, períodos em que o Homora não conseguiu medir e períodos
  em que uma fonte não pôde ser lida.

As entradas são agrupadas por dia e hora. No período de **24 horas**, **Últimas 24 horas**, ao lado da lista (acima dela
numa tela estreita), tem uma linha por hora, das mais novas às mais antigas, com uma marca por entrada: quadrado cheio
conectou, quadrado vazado desconectou, círculo trocou de ponto de acesso, losango é uma falha, anel tracejado é sem
medição. **sem leitura** significa que nenhuma fonte leu aquela hora, **leitura parcial** que alguma não a leu por
inteiro, e **não carregada** que a hora é mais antiga que a lista mostrada, então nenhuma das três é uma hora
tranquila. Selecione uma hora para ver só as entradas dela; **Dia inteiro** volta a todas. Em **Incidentes** e
**Internet**, leitura parcial marca o tempo que o Homora não conseguiu medir. Quando o relógio volta e duas horas
mostram o mesmo horário, cada uma mostra também a diferença para o UTC.

Com 7 ou 30 dias, **Quando aconteceu** mostra como as entradas se distribuem no período: vermelho marca um incidente, e
o sombreado marca o tempo que uma fonte não leu por completo. Com um filtro de categoria ou dispositivo, as barras
contam só o que corresponde a ele, como a lista. Em **Incidentes** e **Internet** elas contam só incidentes, e o
sombreado marca o tempo que o Homora não conseguiu medir.

Filtre por período (24 horas, 7 ou 30 dias), categoria e dispositivo. **Incidentes** mostra os incidentes que o
Homora registrou, com os períodos que ele não conseguiu medir. **Internet** reduz isso às verificações marcadas hoje
como [referências externas de conectividade](services-and-monitoring.md#quando-o-proprio-homora-fica-offline), em um
endereço público; se não houver nenhuma, a tela informa. Os dois deixam de fora o que as fontes de rede viram. O filtro
de dispositivo mostra as mudanças dele e os incidentes das verificações vinculadas a ele. A entrada de um incidente abre as
atualizações e a investigação, como na página do serviço.

Leia a lista com estes limites em mente:

- Uma mudança aconteceu **entre** as duas leituras indicadas, com cerca de um minuto entre elas. Um
  cliente só é dado como ausente depois de duas leituras completas sem ele que ainda listem o ponto
  de acesso dele. Se o ponto de acesso ou rádio sair da lista da fonte, os clientes dele ficam como
  desconhecidos.
- Cada entrada fica na posição do momento mais recente que ela cobre, e uma lacuna ainda aberta vem
  primeiro.
- Uma **lacuna** é um período sem leituras, por exemplo com o Homora parado ou uma fonte
  inalcançável. Não se sabe o que aconteceu nele: nada é registrado como desconectado.
- Leituras **incompletas** não cobriram todos os clientes, então um cliente ausente ainda pode estar
  conectado.
- Várias mudanças opostas e próximas viram uma entrada só, com a contagem.
- Entradas próximas no tempo não estão necessariamente relacionadas, e a lista não as une. A entrada de um incidente
  pode mostrar a [causa provável](dashboard.md#impacto-das-falhas) que o Homora infere dos seus registros, sempre
  marcada como inferência; as cinco mais recentes a mostram de imediato e as outras quando você pedir.

Mudanças de clientes são guardadas por 24 horas; as de pontos de acesso e as lacunas, por 30 dias.
Desligar a coleta, apagar uma fonte ou um dispositivo, editar ou excluir a conexão as remove.
Backups feitos com `bun run backup` não as levam, e exportações portáteis nunca as incluem.

## Topologia

**Rede → Topologia** mostra como as coisas estão ligadas, em três visões. Funciona sem nenhuma
integração, Proxmox ou Docker.

![O mapa físico, da internet até cada dispositivo](../../screenshots/network-topology.png)

- **Física**: os cabos e outros vínculos que você adiciona, o equipamento em que um dispositivo roda
  ou ao qual está ligado e, com a coleta individual ligada, o ponto de acesso de cada cliente sem fio
  cadastrado.
- **Lógica**: VLANs e sub-redes do [plano de endereços](#plano-de-enderecos), os endereços que você
  registrou, os registros que você adiciona a um segmento e a sub-rede em que cai o endereço
  informado por uma fonte.
- **Serviços**: o que depende de quê e a qual equipamento cada serviço está vinculado. Daqui também
  se abre o mapa de serviços.

Cada vínculo diz de onde vem. Um vínculo **confirmado** foi registrado por uma pessoa. Um
**observado** é o que uma fonte informa, e um **deduzido** é uma sub-rede calculada a partir de um
endereço informado; nenhum dos dois é confirmado.

O **Mapa** desenha cada grupo como uma árvore, com o roteador à esquerda e o que depende dele à direita; no celular,
é uma lista recuada. Um vínculo que você adicionou é uma linha tracejada, uma sub-rede calculada a partir de um
endereço é pontilhada, um conflito é vermelho e os demais são contínuos. A **Internet** fica à parte até você dizer por qual equipamento ela entra: use **Informar
entrada da internet** na visão física. É um vínculo que você adicionou, tracejado no mapa, listado em **Lista** e
encerrado ou apagado como os outros. Nada detecta nem confere isso, e você pode registrar mais de um, para dois
provedores, por exemplo. O estado que o nó mostra continua vindo das referências de conectividade; se elas não puderem
ser lidas, ele continua no mapa como desconhecido. Itens sem vínculo são listados abaixo do desenho. Em uma rede
grande, os muitos itens de um mesmo nó são recolhidos em um grupo como **40 itens**; selecione-o para mostrá-los. Os
que não respondem ou precisam de revisão ficam fora do grupo.

**Tráfego no mapa.** Onde o Homora consegue dizer o que um vínculo carregou, duas faixas correm ao lado do trecho final
da linha, recebido acima e enviado abaixo, mais grossas quanto maior o tráfego, e o nó mostra os dois números. O mapa
então afasta as colunas, e um desenho mais largo que a moldura rola para os lados dentro dela. A linha mantém o
próprio traço, então quem responde pelo vínculo continua se lendo igual. Só dois tipos de vínculo as recebem:

- o único vínculo físico de um dispositivo cuja fonte conta o tráfego, como média do último bloco de cinco minutos. O
  dispositivo precisa ter exatamente um vizinho físico, não ser um ponto de acesso e não ser por onde a internet entra,
  porque o que repassa tráfego de outros movimenta mais do que os próprios contadores dizem;
- o vínculo da internet, como média do último minuto medido da interface WAN do roteador, quando há uma única entrada de
  internet e uma única interface WAN com registro ligado.

Um vínculo sem faixas está sem leitura ou mediu zero; o zero aparece escrito como 0. Tráfego local e de internet nunca
são somados. Esses números não aparecem na entrada de internet da lista: veja **Internet** e **Tráfego**.

**Recolher.** O botão **−** e **+** à direita de um nó recolhe e abre o que depende dele, e **Recolher tudo** e **Abrir
tudo** fazem isso no mapa inteiro; um nó recolhido diz quantos itens esconde e quantos deles não respondem. Uma busca
abre tudo. Botão direito, toque longo ou a tecla de menu num nó oferece **Abrir ficha**, **Recolher grupo** ou **Abrir
grupo**, **Adicionar ligação a partir daqui** (visão física) e **Editar dispositivo**.

Selecione um nó para ver abaixo do desenho tudo o que está registrado sobre ele, com o caminho até a ficha.
**Mapa** e **Lista** mostram os mesmos vínculos; a lista também diz desde quando cada um é conhecido (para o que uma fonte informa, desde quando ela lista o
mesmo ponto de acesso ou endereço, e não desde quando você disse que registro ou sub-rede é aquele),
encerra vínculos e é a que se usa com teclado ou leitor de tela. A busca reduz as duas. O mapa desenha no máximo 150 caixas, mas um grupo que você abre sempre mostra pelo menos oito
dos seus itens; os demais são contados nele. Uma rede que não cabe nem recolhida fica em lista até você reduzi-la.

Para adicionar, use **Adicionar vínculo** (física e lógica), **Informar entrada da internet** (física) ou
**Adicionar dependência** (serviços).
Num ponto de acesso informado por uma fonte, **Qual dispositivo é?** o liga ao seu registro; editar a
conexão encerra isso. **Encerrar vínculo** mantém o vínculo em **Vínculos encerrados** com o período
em que valeu, assim como as respostas sobre pontos de acesso que foram encerradas; **Apagar** remove
um adicionado por engano.

Leia com estes limites em mente:

- Mostra o que vale **agora**. Não diz nada sobre como as coisas estavam ligadas antes.
- Um vínculo **vencido** é a última coisa que a fonte disse, não a prova de que ainda vale.
- Clientes cabeados não ganham vínculo observado, porque nenhuma fonte lê portas de switch. Adicione
  esses você.
- **Revisar** e os avisos de conflito mostram divergências. O Homora mantém os dois lados e não
  escolhe nenhum.
- Linhas de um [diagrama](#diagramas) do inventário são só um desenho e não aparecem aqui.

## Planta da casa

**Rede → Casa** desenha a sua casa, andar por andar, e estima onde o Wi-Fi tende a chegar. Funciona sem nenhuma
integração.

![Uma planta com o sinal de Wi-Fi estimado de cada cômodo](../../screenshots/network-house.png)

**Desenhar.** Escolha **Adicionar o primeiro cômodo** e então arraste os cômodos, puxe a alça redonda no canto inferior
direito do cômodo selecionado ou digite as medidas no painel. No teclado, as setas movem o item selecionado e **Shift**
com as setas muda o tamanho do cômodo. Cômodos podem se encostar, mas não se sobrepor; uma sobreposição precisa ser
resolvida antes de salvar. Onde dois cômodos se encostam há uma parede: selecione-a para alternar entre **Alvenaria**,
**Concreto** e **Aberto**. Um cômodo pode apontar para um dos seus [locais](#locais-e-racks), que também podem ser
criados pelo painel. Para colocar um ponto de acesso, escolha um equipamento cadastrado e use **Colocar ponto de
acesso**; cada um fica em um só andar.

Botão direito, toque longo ou a tecla de menu sobre um cômodo, parede, ponto de acesso ou espaço vazio oferecem as ações
daquele item; todas elas também existem como botões ou campos. Em tela de toque, deslizar rola a página, e um item só
acompanha o dedo depois de selecionado. **Andares** podem ser adicionados, renomeados, reordenados e removidos. Nada é
gravado antes de **Salvar**; sair com alterações não salvas pergunta antes, e se outra pessoa salvou nesse meio-tempo
você é avisado e nada do que ela gravou é sobrescrito.

**Sinal.** A visão **Ver sinal** pinta cada cômodo, em 5 ou 2,4 GHz, como bom (acima de -60 dBm), regular ou fraco
(-70 dBm ou pior, também hachurado) e lista os mesmos números por cômodo em uma tabela. **É uma estimativa, não uma
medição**: usa a distância, as paredes desenhadas e uma potência presumida do ponto de acesso, e ignora móveis, pessoas,
portas, janelas, antenas e redes vizinhas. Uma casa de verdade pode diferir bastante. **Cada andar é estimado sozinho; o
sinal de outro andar não entra na conta.** Um ponto de acesso sem resposta, arquivado, aposentado ou em reparo não é
considerado, e a tela diz isso. Com a coleta individual ligada, a leitura atual de um dispositivo sem fio cadastrado,
cujo registro está no local do cômodo, aparece ao lado da estimativa, como medição daquele dispositivo. Veja a
[ADR 0083](../../decisions/0083-house-plan-and-wifi-estimate.md) (em inglês) para o modelo e as fontes.

**O que acontece com os registros.** Remover um local deixa o cômodo com o último nome e sem local. Arquivar um registro
mantém o ponto de acesso na planta sem contá-lo; excluir o registro o tira da planta.

A planta diz como a sua casa é dividida. Ela só aparece na interface web com sessão iniciada: nunca para agentes, na
página pública de status, no Modo TV, em notificações nem nos aplicativos de celular e relógio.

## Energia

**Energia** estima o consumo a partir dos watts e horas por dia que você informa, cada um a partir da sua data, e calcula
o custo com a tarifa vigente em cada dia.

- Há uma tarifa por moeda para toda a instalação, com histórico de datas de vigência.
- Dias sem dados não somam nada e são listados. Desconhecido não é zero.
- Uma peça não é somada a um equipamento que tem os próprios dados.
- **Adicionar leitura de medidor** registra o que você leu em um wattímetro. Aparece como **Medido**, separado, e não
  altera a estimativa.
- **Dias fora de uso** não contam. Um item aposentado ou arquivado deixa de contar depois do seu último dia em uso e
  volta a contar no dia em que é restaurado. Os dois dias contam: o da aposentadoria é o último dia em uso e o da
  restauração é o primeiro dia de volta. Cada parada e cada restauração ficam separadas, e os ciclos se somam
  corretamente.
- Itens aposentados ou arquivados antes desta versão mantêm a data em que foram parados. Itens restaurados antes desta
  versão não têm data de restauração guardada, então o intervalo aposentado ainda conta como em uso; o aplicativo não
  adivinha essa data. As leituras de medidor nunca são alteradas.

## Diagramas

**Diagramas** é um desenho livre de equipamentos, serviços, monitores, notas e grupos. Você desenha as linhas: elas não
mudam dependências, posição no rack ou endereços. Só os rótulos de estado vêm dos monitores. As setas movem o elemento
focado e Delete o retira do desenho; há desfazer e refazer, e os elementos e linhas também aparecem em texto.

## Etiquetas

**Imprimir etiqueta** em um item, ou **Imprimir etiquetas** na lista, gera códigos QR que abrem o registro após o login. O
código leva o endereço do seu Homora e uma referência opaca, sem nome, número de série ou outro detalhe.

Antes de imprimir, abra o Homora pelo endereço que os outros dispositivos usam: um endereço `localhost` só funciona
naquele computador. **Imprima as etiquetas de novo** se o endereço do Homora mudar, se você passar para outra instalação
importando um arquivo portátil como cópia (os registros ganham novas referências) ou depois de excluir e recriar um
registro. Restaurar um backup do banco mantém as referências.

## Importação CSV

**Importar CSV** lê uma linha de cabeçalho e até 500 linhas (512 KB). Baixe o modelo, associe as colunas e veja a prévia:
cada linha é nova, possível duplicata ou precisa de correção. Nada é gravado enquanto houver erros, duplicatas só são
criadas se você pedir, e a importação é tudo ou nada. Campos de especificação personalizados não são importados.

## Backup e transferência

Um [backup do banco](import-export-backup.md#backup-e-restauração) contém o inventário inteiro e é a forma de
recuperá-lo.

A exportação de configuração também pode levá-lo: ative **Incluir o inventário físico**. Esse arquivo contém números de
série, etiquetas, fornecedores, preços, anotações, locais e endereços de rede, então compartilhe com cuidado. Na
importação, registros já presentes ficam como estão, monitores só são vinculados quando nome e endereço coincidem
(monitores avulsos nunca são vinculados sozinhos) e as fontes externas precisam ser conectadas de novo. Um inventário
grande demais para o limite de 1 MB não pode ser exportado assim.

Arquivos com inventário usam a versão 13 do formato, 14 quando há dispositivos de rede, 15 quando há vínculos
manuais de [topologia](#topologia), 16 quando um dispositivo de rede tem um tipo escolhido por você ou 17 quando há uma
[planta da casa](#planta-da-casa); versões anteriores recusam uma versão que não conhecem, e arquivos sem inventário não
mudam. Os andares de um arquivo são acrescentados à instalação; um andar que ela já tem fica como está. A prévia da
importação nomeia cada andar ou ponto de acesso que ficar de fora, e uma planta que desrespeite uma regra da planta fica
de fora com um aviso, enquanto o resto do inventário é importado. O arquivo leva os períodos fora de uso de cada
registro, então as estimativas continuam iguais após uma importação. Ele leva o que você digitou sobre os dispositivos
de rede e nunca o que uma fonte coletou nem o seu consentimento para coletar. Um registro que já existe aqui não recebe
os dados de rede do arquivo; a prévia da importação nomeia cada um cujos dados guardados são diferentes, para você
informá-los manualmente ou importar uma cópia.

## Atualização e retorno

A atualização só acrescenta tabelas e colunas; cartões, configurações e histórico são preservados. Como em qualquer atualização,
[faça antes o backup do banco e das chaves](import-export-backup.md#backup-e-restauração). Para voltar, restaure esse
backup e execute a imagem anterior com ele: a versão antiga não entende o banco atualizado, e o que foi registrado depois
do backup se perde.

## Agentes e privacidade

Agentes não têm acesso a menos que você conceda `inventory:read` ou `inventory:propose`, e mesmo assim veem um resumo
curto e não mudam nada sem sua aprovação. Dispositivos cadastrados em **Rede → Dispositivos** não aparecem para agentes,
porque os nomes costumam identificar uma pessoa; um equipamento que só ganhou um perfil de rede continua como antes. Veja [Agentes e MCP](agents-and-mcp.md#inventário-físico). O inventário não
aparece na página pública de status nem nas telas do celular, relógio ou TV.

# Integrações e widgets

Integrações são opcionais e permitem exibir dados de serviços externos. As consultas são de leitura; Homora não altera a infraestrutura por meio delas. Uma **conexão** guarda o endereço e as credenciais de um serviço. Um **widget** apresenta dados dessa conexão em um cartão ou em uma página.

![Página de integrações](../../screenshots/integrations.png)

Quer ver todas as integrações e widgets antes? Veja a [galeria de widgets](widget-gallery.md).

## Adicione uma conexão

1. Abra **Integrações** e escolha adicionar uma conexão.
2. Selecione o tipo e preencha endereço e credenciais. Prefira uma conta ou token somente de leitura.
3. Autorize rede privada quando necessário. Para uma autoridade certificadora privada, informe apenas o certificado público PEM.
4. Salve e teste. O cartão informa o resultado e a causa de uma falha.

A conexão é feita pelo backend, portanto o endereço precisa ser acessível a partir de onde o Homora roda. `localhost` dentro de um contêiner aponta para o próprio contêiner. Conexões autenticadas exigem HTTPS e validação de certificado; não desative TLS para contornar erros.

## Widgets

Na aba de widgets, escolha o tipo, a conexão e o cartão. Widgets de página são adicionados no Resumo (**Personalizar → Adicionar widget**) ou em Serviços; o relógio e a nota não exigem conexão. A nota aceita até 4.000 caracteres de Markdown básico: parágrafos, quebras de linha, negrito, itálico, listas e links HTTP(S). Ela pode ter um nome opcional e acompanha as exportações da configuração. HTML, imagens, tabelas e blocos de código não são exibidos como tais. A barra superior opcional pode mostrar data, hora e dados de uma conexão Proxmox.

As integrações incluem Proxmox, Jellyfin, Home Assistant e outras. Proxmox, Uptime Kuma, Coolify, Cloudflare, Tailscale e Omada foram validadas com serviços reais; a cobertura e a validação ao vivo das demais variam, então consulte a [referência de integrações em inglês](/integrations) antes de depender de uma integração específica.

A integração **TP-Link Omada** mostra, para um site, os clientes (Wi-Fi e cabo), pontos de acesso, switches e gateways e os alertas não resolvidos das últimas 24 horas. Use uma credencial de Cliente com a função Viewer, o ID do Omada e o ID do site (informados manualmente). O endereço HTTPS do Controller deve ser um nome que resolva dentro do contêiner do Homora e conste no SAN do certificado; não há exceção para a verificação do nome. O certificado que o Controller de software gera para si não é aceito como CA: instale no Controller um certificado emitido pela sua CA ou por uma pública. Com CA privada, anexe o certificado da CA (PEM) à conexão; sem ela, ou com a errada, a conexão falha com um erro de certificado explícito. Se o nome só resolve na sua rede local, mapeie-o no contêiner com `compose.extra-hosts.yml` (`HOMORA_EXTRA_HOST=nome:endereço`), conforme o [guia de implantação em inglês](/user-guide/deployment). Se o histórico de clientes estiver desativado no Controller, os clientes aparecem como `—` em vez de zero; no Controller 6.4, uma instalação nova vem com ele desativado. O histórico de métricas não está implementado. A integração foi validada com um Controller 6.3 em um site com um único gateway, sem pontos de acesso ou switches (2026-12-03); em 2026-12-25 um Controller 6.4.0.53 virtual, sem dispositivos nem clientes, exercitou a credencial Viewer e as falhas de credencial, permissão e reinício (software, sem hardware). Sites com mais dispositivos seguem pendentes. Opcionalmente, e desligada por padrão, a mesma conexão pode listar [clientes individuais e o ponto de acesso de cada um](inventory.md#dispositivos-de-rede); as linhas de clientes foram testadas apenas com dados sintéticos. Veja a [referência em inglês](/integrations#tp-link-omada-controller).

A integração **OpenWrt** (validada com um roteador 25.12.7 virtual, com Wi-Fi simulado, em 2026-12-25; **não testada em hardware**) lê um roteador ou ponto de acesso por ubus, em HTTPS (`POST /ubus`), sem SSH, sem varredura e sem alterar nada. O resumo mostra versão, tempo ligado, interfaces e os bytes recebidos e enviados em cada uma — totais desde o início, nunca uma velocidade. Com a coleta individual consentida, desligada por padrão, lista os clientes Wi-Fi e as concessões DHCP. **Uma concessão DHCP não confirma presença**, e as leituras não dizem quais aparelhos com cabo estão conectados, então essa contagem é desconhecida, nunca zero. Use o OpenWrt **25.12.7 ou posterior**: nas versões 25.12 anteriores, `/ubus` responde ao método `list` sem login ([GHSA-788h-w5m4-j5xv](https://github.com/openwrt/uhttpd/security/advisories/GHSA-788h-w5m4-j5xv)); o 24.10 não foi verificado.

Para preparar o roteador (passos seus, como administrador; a matriz de versões e os limites estão na [referência em inglês](/integrations#openwrt)):

1. Tenha `uhttpd-mod-ubus`, `rpcd-mod-iwinfo` e `rpcd-mod-luci`, que uma imagem com LuCI normalmente traz. Sem HTTPS no roteador, instale `luci-ssl`.
2. Crie `/usr/share/rpcd/acl.d/homora.json`, só com leituras, e inclua o arquivo em `/etc/sysupgrade.conf` para ele não se perder na atualização do firmware. Para nunca compartilhar dados de clientes, deixe `"iwinfo": ["devices"]` e `"luci-rpc": ["getBoardJSON"]`; o `info` de `system` fica:

   ```json
   {
     "homora": {
       "description": "Read-only access for Homora",
       "read": {
         "ubus": {
           "system": ["board", "info"],
           "network.interface": ["dump"],
           "network.device": ["status"],
           "iwinfo": ["devices", "info", "assoclist"],
           "luci-rpc": ["getDHCPLeases", "getBoardJSON"]
         }
       }
     }
   }
   ```

   `getBoardJSON` é nova, **opcional**, e só alimenta a lista de [portas do roteador](inventory.md#dispositivos-de-rede): o Homora guarda apenas os nomes das portas. Ela devolve o `/etc/board.json` inteiro, que em alguns equipamentos também contém a senha de Wi-Fi de fábrica: o Homora a descarta, mas o login que você criar consegue lê-la. Deixe `getBoardJSON` de fora para que ela não fique legível; o resto funciona sem a permissão. A lista de portas foi lida de um roteador x86 virtual com a 25.12.7 (2026-12-26); switches DSA, nomes iguais aos da caixa, SFP e hardware continuam não verificados. Uma lista de acesso escrita para uma versão anterior continua lendo o que lia, e o cartão das portas diz o que falta; para incluir, acrescente `"getBoardJSON"` à lista `luci-rpc` e rode `/etc/init.d/rpcd restart`.

3. Crie um login que só tenha essa lista. `uhttpd -m` mostra o hash da senha. **Nunca deixe a opção de senha vazia: o rpcd passa a aceitar qualquer senha.**

   ```sh
   uhttpd -m 'uma-senha-longa-e-aleatoria'
   uci add rpcd login
   uci set rpcd.@login[-1].username='homora'
   uci set rpcd.@login[-1].password='<o hash mostrado acima>'
   uci add_list rpcd.@login[-1].read='homora'
   uci commit rpcd
   /etc/init.d/rpcd restart
   ```

4. Dê ao roteador um certificado com o nome que você vai digitar. O certificado que o OpenWrt gera sozinho não é marcado como autoridade, e o Homora não o aceita como CA. Use um da sua CA ou gere um autoassinado no seu computador (`IP:` no lugar de `DNS:` se conectar pelo endereço), instale como `/etc/uhttpd.crt` e `/etc/uhttpd.key` e rode `/etc/init.d/uhttpd restart`. Não exponha `/ubus` na WAN.

   ```sh
   openssl req -x509 -newkey rsa:2048 -nodes -days 397 -subj '/CN=router.lan' \
     -addext 'subjectAltName=DNS:router.lan' -keyout uhttpd.key -out uhttpd.crt
   ```

5. No Homora, adicione uma conexão **OpenWrt** com o endereço HTTPS sem caminho, o usuário e a senha, anexe `uhttpd.crt` (ou a sua CA) em _Avançado_ e permita a rede privada. Com um certificado anexado, essa conexão confia somente nele, não nas autoridades públicas: anexe a raiz da sua CA, e nada se uma autoridade pública emitiu o certificado do roteador. Quando nada pode ser lido, a conexão falha; o log do servidor diz se a lista de acesso recusou as leituras ou se o roteador não as tem (confira `rpcd-mod-iwinfo` e `rpcd-mod-luci`), e, com a coleta individual ligada, as telas de Rede também. Se a lista recusava tudo e você a corrigiu e reiniciou o `rpcd`, o Homora pode levar até cinco minutos para voltar a ler.

Para retirar o acesso, apague o login ou troque a senha e rode `/etc/init.d/rpcd restart`; sem o reinício, o Homora para em até cinco minutos.

A integração **MikroTik** foi validada em 2026-12-26 num Cloud Hosted Router virtual, RouterOS 7.25.3 estável, em QEMU, sem hardware e sem rádio. A imagem long-term 7.24.8 foi conferida com o checksum publicado pela MikroTik e não foi iniciada. As fixtures escritas à mão a partir do manual 7.26 continuam; o manual estava à frente da versão estável. Ela lê um roteador por HTTPS (`GET /rest`), com HTTP Basic, sem varredura e sem alterar nada. O resumo mostra a versão do RouterOS, o tempo ligado, as interfaces e os bytes recebidos e enviados em cada uma — totais desde o início, do ponto de vista do roteador, nunca uma velocidade. Esses contadores alimentam o histórico de tráfego que o Homora já guarda. Crie um grupo só com `read`, `api` e `rest-api`; não use o grupo embutido `read`, que também pode reiniciar o roteador e ver segredos. A política `sensitive` não é necessária e não é concedida. Anexe a CA do roteador no campo de CA que a conexão já tem. Nesse roteador virtual o `www-ssl` ficou só em TLS 1.2, que foi a versão negociada. Com a coleta individual consentida, desligada por padrão, lista os clientes Wi-Fi dos menus `wifi` e `wireless`. Se a tabela `wifi` vem vazia, a `wireless` ainda é lida; se as duas têm estações, as duas entram, sem repetir o mesmo endereço. Nesse CHR, só com o pacote `routeros`, a tabela `wifi` veio vazia e o menu `wireless` não existe, então a lista ficou em zero. **Uma concessão DHCP não prova presença e não cria um cliente**, e os aparelhos com fio não são observados, então essa contagem é desconhecida, nunca zero. Um menu de rádio ausente nas duas tabelas é "não suportado", não zero clientes. Os clientes de um CAPsMAN do pacote Wi-Fi aparecem na tabela do controlador; o CAPsMAN antigo do pacote `wireless` (`/caps-man`) fica de fora. Campos de uma estação (`bytes`, banda, `authorized`) não foram vistos, porque não havia cliente de rádio. Interfaces com tipo terminado em `-in` ou nome no formato `<...>` são omitidas do resumo e do histórico de tráfego para proteger identidades de sessões; outras interfaces que correspondam a essas regras também são omitidas, mas `pppoe-out` permanece. Nomes aceitam Unicode e espaços, até 64 caracteres sem controles. Sinal fora de -127 a 0 dBm fica desconhecido. Os pontos de acesso são inferidos das estações: quando o último cliente sai de um rádio, ele deixa de ser listado e a saída pode não ser registrada. A [referência de interfaces](https://manual.mikrotik.com/docs/cli-reference/interface/) não enumera os valores de tipo dos rádios, inclusive virtuais. Os detalhes estão na [referência em inglês](/integrations#mikrotik).

A integração **UniFi Network** (lida em 2026-12-26 num UniFi OS Server 6.0.24 virtual, Network 10.6.109, sem aparelhos adotados e sem hardware) lê a API local oficial (OpenAPI 11.1.65) em HTTPS, em `/proxy/network/integration`, e não usa o conector na nuvem. O resumo mostra a versão do aplicativo, o estado dos dispositivos e o total de clientes conectados. Nesse software a versão lida foi 10.6.109; 11.1.65 é a especificação, não essa compilação. Com a coleta individual consentida, desligada por padrão, lista os clientes e o ponto de acesso de cada cliente Wi-Fi. Clientes VPN e Teleport não são tratados como cabo nem como Wi-Fi. A API oficial não traz sinal, banda, bytes por cliente nem contadores de interface neste resumo. Informe o UUID do site à mão; o Homora confere o id na lista e não há seletor. Um administrador local criou a chave sem conta da Ubiquiti. A UniFi não documenta uma chave somente leitura para esta API, e nesse console a chave copiou as permissões do dono; o Homora só envia GET. Para um certificado privado ou autoassinado, anexe o certificado da conexão, mesmo sem a marca de CA, e permita a rede privada. **Leituras não documentadas**, desligadas por padrão, foram aceitas com a mesma chave em listas vazias de estações e dispositivos. Elas podem parar numa atualização. Os bytes por cliente continuam desconhecidos. Com o campo desligado, esses caminhos não são pedidos. Veja a [referência em inglês](/integrations#unifi-network).

A integração **OPNsense** foi **validada num firewall virtual 26.7 em 2026-12-26, sem hardware**. O resumo traz versão, tempo ligado, estados e os bytes de cada interface. Com a coleta individual consentida, lista vizinhos ARP e NDP. **Um vizinho não confirma presença**, não há Wi-Fi, banda nem sinal, e as contagens de cabo e Wi-Fi ficam desconhecidas, nunca zero. **Ler concessões DHCP** fica desligado por padrão. Os privilégios Services: DHCP: Kea(v4) e Kea(v6) também permitem alterar o DHCP, apagar concessões e controlar o serviço. O Homora só lê concessões, e só enquanto isto está ligado. Desligado, nenhum pedido ao Kea sai. A recusa ou a falta do plugin não derruba o resto. A chave de API vai como usuário do HTTP Basic, o segredo como senha, sempre em HTTPS, e uma CA privada é aceita na conexão. **All pages** não é necessário. Os privilégios e os caminhos estão na [referência em inglês](/integrations#opnsense).

Para criar uma integração, siga o [guia do SDK em inglês](/adapters). Para contêineres, veja [descoberta Docker](docker-discovery.md).

## Escolha o que o widget mostra

Em **Informações exibidas**, no diálogo do widget, desmarque o que não quer ver. A prévia abaixo da lista acompanha a
escolha. Para abrir:

- em um widget de cartão, pelo menu do cartão (botão direito ou toque longo, depois **Configurar** e o nome do widget)
  ou em **Integrações → Widgets**;
- em um widget de página ou do Resumo, por **Editar** no menu **⋯**.

Cada widget guarda a própria escolha: a mesma conexão pode mostrar CPU em um cartão e só as VMs em uma página. Um
widget de conexão mantém pelo menos um valor. Erros e avisos de dado antigo ou cortado sempre aparecem. Uma informação
criada em uma versão futura do Homora já vem marcada. **Marcar todas** traz tudo de volta.

O relógio continua com as opções próprias de segundos e data. Nota, links rápidos e calendário não têm o que ocultar.

As exportações guardam essa escolha nos widgets locais. Uma versão anterior do Homora recusa um widget local com algo
oculto; mostre tudo antes de exportar para ela.

[Leia o guia completo de integrações e widgets em inglês](/user-guide/integrations-and-widgets).

## Contagem regressiva

Adicione o widget de página **Contagem regressiva** para um evento. Informe nome, data e hora locais e escolha um fuso IANA ou o fuso do navegador. O contador atualiza a cada minuto enquanto a aba está visível. Após o evento, ele permanece visível em texto atenuado por padrão; selecione **Ocultar automaticamente** para escondê-lo. Widgets ocultos permanecem salvos; use **Gerenciar contagens ocultas** para editá-los ou removê-los. Cada evento usa um widget.

Se uma mudança de horário tornar a hora ambígua, vale a primeira ocorrência. Se a hora não existir, ela avança pelo intervalo da mudança. A data e hora resolvidas ficam visíveis; o contador não anuncia cada minuto. Contagens são incluídas na exportação e importação sem conexão.

A arquitetura interna dos módulos de widget e suas fronteiras estão descritas no [ADR 0026 em inglês](/decisions/0026-widget-modules).

## Calendário mensal

Adicione um widget de página **Calendário** para ver o mês atual sem conexão. Escolha o primeiro dia da semana ou **Automático**, que segue o idioma da interface, e um fuso IANA ou o fuso do navegador. Navegue entre meses e use **Hoje** para voltar. O mês exibido é temporário; ao recarregar, volta ao mês atual. A data atualiza à meia-noite com a aba visível e ao retornar a uma aba oculta. Números de semana e eventos não são exibidos. O calendário aceita os tamanhos normal e largo; sua configuração é incluída na exportação e importação.

Adicione **Resumo do homelab** para ver as contagens atuais de monitores no ar, degradados, fora do ar, em manutenção e sem medição. Ele usa o monitoramento interno do Homora e não precisa de conexão. Escolha grupos e páginas para limitar o resumo; uma seleção vazia inclui todos. Sondas independentes são incluídas quando nenhum grupo ou página está selecionado. É possível ocultar a linha sem medição; a contagem continua no total e na barra. Selecione um estado para filtrar Serviços. Fora do Resumo e de Serviços as contagens são informativas. O widget identifica leituras antigas ou falhas. As seleções usam nomes: um nome ausente após importar não corresponde a nada.

## Incidentes recentes

Adicione **Incidentes recentes** para ver interrupções do monitoramento, das mais recentes para as mais antigas, com incidentes em andamento primeiro. Escolha 24 horas, 7 dias ou 30 dias, até 10 itens (5 por padrão), uma duração mínima opcional e filtros opcionais de páginas e grupos. Ao selecionar os dois filtros, ambos devem corresponder; não selecione nenhum para incluir todos, inclusive sondas independentes. Um clique no serviço abre sua gaveta; em uma sonda, abre a página de sondas. O tamanho largo mostra o motivo curto do monitor; o rail e telas pequenas usam a apresentação normal. Cada incidente ocupa uma linha, mesmo quando há vários do mesmo serviço. Datas seguem [Data e hora](appearance.md#data-e-hora).

O período inclui incidentes que o atravessam, inclusive um incidente antigo ainda em andamento. Atualmente não há poda automática por idade dos incidentes, mas o monitoramento pode não ter existido durante todo o período escolhido. Os dados atualizam a cada minuto; se a atualização falhar, o último resultado permanece marcado como desatualizado. Os filtros usam nomes para sobreviver à exportação e importação; após renomear ou remover uma página ou grupo, edite os filtros. O widget e sua configuração são portáveis e não precisam de conexão.

### Problemas atuais

Adicione **Problemas atuais** para manter visíveis os monitores fora do ar e degradados por latência. Os problemas de indisponibilidade mais antigos aparecem primeiro, seguidos dos degradados, com o motivo curto do monitor e o tempo desde o início do incidente, quando conhecido. A degradação por latência mostra quando foi observada pela primeira vez na execução atual do servidor; após reiniciar, a duração anterior é desconhecida. Escolha de 1 a 10 itens (cinco por padrão), inclua ou não a degradação por latência e selecione páginas e grupos. Uma seleção vazia inclui todos; quando ambas estão preenchidas, o cartão deve corresponder às duas. Sondas independentes não têm grupo nem página e aparecem apenas quando ambas as seleções estão vazias. Abra uma linha de cartão para ver seus detalhes; uma sonda abre o gerenciamento de sondas.

Monitores em manutenção, sem medição ou bloqueados por política não entram na lista; uma linha discreta conta os dois últimos. O widget indica quantos resultados estão visíveis quando há mais, avisa sobre leituras desatualizadas e mantém a leitura anterior se a atualização falhar. Ele atualiza a cada minuto sem executar uma nova verificação. Cada widget tem seu próprio estado de erro. Não exige conexão e acompanha a exportação da configuração. Os filtros usam nomes de páginas e grupos para permitir a transferência entre instalações; após renomear um deles, atualize a seleção do widget.

### Feed RSS / Atom

Adicione **Feed RSS / Atom** para acompanhar entradas recentes de um feed RSS 2.0 ou Atom 1.0 diretamente em uma página do painel. Configure a URL do feed, um título de exibição opcional e quantas entradas mostrar (1–10, cinco por padrão). O widget suporta tamanhos normal e largo e é incluído nas exportações e importações de configuração sem exigir conexão.

Os feeds são buscados exclusivamente pelo backend com tempo limite de 8 segundos, limite de resposta de 512 KB, sem redirecionamentos e com cache em memória. Por padrão, apenas HTTPS e endereços públicos são permitidos, e URLs com credenciais embutidas (`user:pass@`) são rejeitadas. Ative **Permitir HTTP e endereços de rede privada/LAN** apenas para feeds confiáveis na sua rede local. Marcações nos títulos são removidas para texto puro, links das entradas são restritos a `http:` e `https:`, e falhas na atualização mantêm as últimas entradas em cache marcadas como desatualizadas.

### Clima

Adicione **Clima** para exibir as condições atuais (temperatura, condição e máxima/mínima de hoje) e uma previsão curta em uma página do painel. O widget suporta os tamanhos `normal` (previsão de 3 dias) e `largo` (previsão de até 5 dias com sensação térmica, umidade, velocidade do vento e probabilidade de chuva), além de unidades em `°C (Métrico)` e `°F (Imperial)`.

Escolha entre o provedor **Open-Meteo** sem chave de API (padrão) ou **OpenWeatherMap** (exige uma chave de API, armazenada criptografada no servidor e nunca incluída na configuração da página ou exportações). Configure o local pela busca de cidades no backend, coordenadas manuais e rótulo opcional, ou pelo botão sob demanda de geolocalização do navegador (disponível apenas em contextos seguros como `https:` ou `localhost` e nunca acionado automaticamente ao carregar). As requisições de clima passam pelo backend com cache em memória de 10 minutos, e falhas de atualização mantêm a última previsão em cache marcada como desatualizada.

### Histórico de latência de serviço

Adicione **Histórico de latência** e selecione um cartão de serviço. Escolha 24 horas, 7 dias ou 30 dias e tamanho normal ou largo. O gráfico mostra a mediana das verificações bem-sucedidas em cada intervalo; lacunas indicam que nenhuma medição válida foi registrada. Uma falha curta pode ficar oculta em um intervalo que também tenha verificações bem-sucedidas. São exibidas apenas verificações brutas retidas por até 30 dias e correspondentes à configuração atual do monitor.

Quando a medição estiver desatualizada ou o serviço não puder ser medido, o widget identifica a última medição válida e seu horário, sem chamá-la de atual. Uma verificação fica desatualizada após mais de duas vezes o intervalo configurado. Se o cartão for excluído, selecione outro explicitamente. A exportação preserva período e tamanho, mas limpa a seleção local; escolha o serviço novamente após importar. Backups do banco preservam a seleção.

### Validade dos certificados

O widget de página **Validade dos certificados** lista cartões de serviço configurados com verificação TLS, começando pela expiração mais próxima. Ele mostra até cinco e informa quando há mais resultados. O aviso de 7, 14, 30 ou 60 dias afeta apenas a apresentação, sem alterar o monitoramento ou os alertas. Um certificado não expirado ainda pode ser inválido. Após uma falha, uma observação anterior pode aparecer com seu horário; uma expiração desconhecida não é considerada expirada. As observações são mantidas por até 30 dias e correspondem à configuração atual da verificação. O widget não executa novas verificações.

Os filtros opcionais de páginas e grupos usam nomes para portabilidade. Se um nome selecionado for removido ou renomeado, edite o widget: a seleção não é ampliada automaticamente. Se a atualização falhar, o último resultado fica marcado como desatualizado. Selecione uma linha para abrir os detalhes do serviço.

## Referências de conectividade

As sondas marcadas como referências de conectividade, cada uma com destino local ou externo, estado,
tempo de resposta e última verificação. Uma leitura antiga mantém o último estado e avisa que é
antiga. Uma referência falhando não prova que o seu provedor caiu. São listadas até 20.

## Clientes da rede

Quantidade de clientes com e sem fio de uma conexão Omada. Zero aparece como zero; um valor que o
controlador não informa não aparece como zero. A conexão é local a cada instalação e precisa ser
selecionada novamente após a importação.

## Entidades do Home Assistant

Adicione **Entidades do Home Assistant** como widget de página, escolha uma conexão salva do Home Assistant e informe de 1 a 8 IDs de entidade (um por linha). O widget atualiza a cada 30 segundos; o backend mantém por 15 segundos o resultado de cada combinação de conexão e seleção e faz um `GET /api/states/<entity_id>` fixo por ID, com no máximo duas requisições simultâneas. Somente o ID, o estado e o horário da última atualização são retornados; atributos, inclusive localização ou dados de câmera, não são enviados ao navegador. Uma resposta 404 ou outra falha aparece apenas na linha daquela entidade. O campo existente da conexão para o widget legado de uma entidade permanece igual. O token ainda pode ler tudo o que a conta do Home Assistant permite; escolher IDs limita as requisições, mas não reduz as permissões do token. A validação com serviço real está pendente.

Os IDs selecionados são mantidos ao exportar e importar a configuração do widget; a conexão é local a cada instalação e precisa ser selecionada novamente após a importação.

## Tarefas do Healthchecks

Adicione **Tarefas do Healthchecks** como widget de página e escolha uma conexão Healthchecks existente. Ele lista até 50 checks, primeiro os inativos e atrasados, seguidos dos novos, pausados e ativos; estados não reconhecidos aparecem como desconhecidos. É possível configurar o limite de linhas. Os nomes e o horário do último ping ficam visíveis ao administrador autenticado. O horário da leitura e os estados de leitura antiga ou falha aparecem separadamente. Um check bem-sucedido não verifica se um backup pode ser restaurado. A conexão requer uma chave do projeto somente de leitura. A validação em serviço real está pendente.

## Sistemas do Beszel

Adicione **Sistemas do Beszel** como widget de página e escolha uma conexão Beszel existente. Ele mostra as contagens de sistemas no ar, fora do ar, pausados, pendentes e desatualizados, e desconhecidos quando essa contagem não é zero, além de uma lista curta dos sistemas que precisam de atenção (fora do ar, depois desatualizados, desconhecidos e pendentes). Sistemas no ar e pausados entram na contagem e ficam de fora dessa lista. A lista não é uma linha por host. O padrão é 5 e o máximo é 8. CPU, memória e disco são porcentagens do registro atual do sistema no hub.

A conexão precisa do endereço HTTPS do hub, do e-mail de um usuário dedicado com papel somente leitura e da senha desse usuário. Compartilhe cada sistema com esse usuário no Beszel. Deixe `SHARE_ALL_SYSTEMS`, `MFA_OTP` e `DISABLE_PASSWORD_AUTH` desligados e não use uma conta de administrador. HTTP simples não é aceito, inclusive em rede privada. Para um certificado privado, anexe a CA pública. Trocar o e-mail da conta pede a senha de novo. Um sistema que o Beszel ainda marca como no ar, mas que não atualiza há mais de cinco minutos, aparece como desatualizado. Pausado nunca aparece como no ar ou fora do ar. Hubs Beszel recentes limitam o login a 10 tentativas por minuto por endereço; o Homora reutiliza a sessão e espera, em vez de repetir o login. A validação em um hub real está pendente.

## Câmeras do Frigate

Cadastre uma conexão **Frigate** e use-a como widget de um card. Ele mostra quantas câmeras estão no ar, os eventos das últimas 24 horas, os três rótulos mais frequentes, o total de reconexões e paradas na última hora (quando houver) e até oito câmeras, com as que têm problema primeiro. Nenhuma imagem, gravação ou miniatura é exibida. Acima de 1000 eventos, a contagem aparece como `1000+`.

A conexão precisa do endereço HTTPS da porta autenticada (8971 por padrão, nunca a 5000) e de um usuário dedicado com o papel `viewer`, nunca `admin`. Para o certificado autoassinado, anexe a CA. O **Nome do cookie de sessão** só precisa ser preenchido se você alterou `auth.cookie_name`. Uma câmera desabilitada no Frigate aparece como desabilitada, não como fora do ar. A validação em uma instância real está pendente.

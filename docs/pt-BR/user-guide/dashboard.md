# Dashboard

O botão de paleta no cabeçalho do Resumo define a cor, o ícone da aba, a paisagem e a intensidade da cor da página atual. O botão de imagem oculta ou mostra a ilustração. Essas escolhas ficam neste navegador e não entram na exportação. A cor automática segue o destaque personalizado do tema. Renomear ou mover uma página mantém sua aparência.

O Homora tem três visões do seu homelab:

| Visão          | Endereço       | Para que serve                                                              |
| -------------- | -------------- | --------------------------------------------------------------------------- |
| **Resumo**     | `/`            | O Início: o que precisa de atenção, a saúde geral e os serviços fixados.    |
| **Serviços**   | `/services`    | Os cartões em páginas e grupos, com filtros, layouts, mapa e **Organizar**. |
| **Manutenção** | `/maintenance` | Todas as janelas abertas ou agendadas e a forma de agendar uma nova.        |

![Dashboard do Homora](../../screenshots/dashboard-dark.png)

## Navegação

No computador e no tablet, uma **barra de ícones** à esquerda abre **Início**, **Serviços**, **Mapa**, **Sondas**,
**Integrações**, **Agentes**, **Atividade**, **Ferramentas** e **Configurações**, com o botão de tema e o menu da conta no final.
No celular, **Ferramentas** fica em **Mais**. O nome
de cada ícone aparece ao apontar ou focar. O cabeçalho traz **Resumo**, **Serviços** e **Manutenção** nessas visões
(nas outras, o caminho de volta), a paleta de comandos, a pílula de saúde, o sino e **Novo serviço**.

## O Resumo

Quando nada precisa de atenção, a confirmação compacta mostra a verificação mais recente entre os itens do widget, se disponível. Outros itens podem ter sido verificados antes.

Em telas largas, widgets com rolagem liberam as linhas que não usam. **Personalizar** mostra os tamanhos salvos. Se o conteúdo crescer além desse espaço, o widget permite rolagem.

O Resumo é uma grade de widgets. Todos podem ser movidos, redimensionados, removidos e adicionados de novo. Cada página
nasce com uma organização pronta dos widgets próprios do Resumo:

| Widget                      | O que mostra                                                                                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fixados**                 | Os serviços fixados, a um clique, com **Detalhes**.                                                                                                                   |
| **Precisa de atenção**      | As causas prováveis do que está fora do ar e o que está lento. Quando não há nada, ele diz isso, com texto próprio quando há estados desconhecidos ou desatualizados. |
| **Todos os serviços**       | Uma pequena janela por serviço; forma e cor mostram o estado.                                                                                                         |
| **Hosts**                   | Cada nó do Proxmox que roda cartões, com estado e contagens.                                                                                                          |
| **Sondas**                  | Estado e latência de cada sonda.                                                                                                                                      |
| **Números de saúde**        | Disponibilidade média, incidentes, tempo médio de recuperação e certificados perto de vencer.                                                                         |
| **Propostas de agentes**    | Quantas propostas aguardam revisão.                                                                                                                                   |
| **Serviços por estado**     | Selecionar um estado abre Serviços filtrado por ele.                                                                                                                  |
| **Meta de disponibilidade** | A disponibilidade alcançada e o orçamento de erro restante.                                                                                                           |
| **Latência agora**          | Os mais lentos primeiro, com o limite de lentidão de cada serviço.                                                                                                    |
| **Próximas manutenções**    | Janelas abertas e agendadas.                                                                                                                                          |
| **Seus widgets**            | Os demais widgets da página (relógio, notas, integrações…), por padrão ao lado da latência e das manutenções.                                                         |

Esses onze pertencem ao Resumo. Em **Personalizar**, use **Editar** em um deles para filtrar, dar um nome ou enviá-lo
a outra página:

- **Fixados**, **Precisa de atenção**, **Todos os serviços**, **Hosts**, **Serviços por estado**,
  **Latência agora** e **Próximas manutenções** podem mostrar somente alguns grupos ou páginas. Com os dois escolhidos,
  o serviço precisa atender a ambos. Widgets filtrados deixam as sondas de fora.
- **Sondas** pode mostrar somente algumas sondas.
- **Números de saúde**, **Meta de disponibilidade** e **Propostas de agentes** sempre consideram a instalação inteira.

Sem nada marcado, o widget mostra tudo. Um widget filtrado escreve a seleção acima do conteúdo. A seleção usa nomes:
depois de renomear ou remover um grupo, página ou sonda, edite o widget; ele nunca passa a mostrar mais do que você
escolheu. Adicione um widget de novo para acompanhar outra parte, como um cartão de latência por grupo.

**Hosts** e **Propostas de agentes** só aparecem quando há algo a
mostrar. Um widget ainda sem conteúdo diz o que fazer. Antes do primeiro serviço, eles não aparecem. Selecionar um
serviço abre os detalhes em um painel. Avisos de dados desatualizados ou ilegíveis ficam fixos acima da grade.

### Personalizar o Resumo

Clique em **Personalizar**. Nada é salvo até **Concluir**; **Cancelar** descarta as mudanças.

![O Resumo sendo personalizado](../../screenshots/summary-customize.png)

- **Mova** um widget arrastando-o, ou use **Mover para antes** e **Mover para depois** no menu `⋯`.
- **Redimensione** arrastando o canto, ou use **Mais largo**, **Mais estreito**, **Mais alto** e **Mais baixo** no menu.
  A grade tem 12 colunas, cada widget tem um tamanho mínimo e eles nunca se sobrepõem: seguem a ordem e preenchem os
  espaços livres. **Fixados**, **Precisa de atenção**, **Números de saúde** e **Serviços por estado** também crescem para
  mostrar todo o conteúdo; os demais ganham rolagem quando ele não cabe.
- **Remover**, no menu `⋯` do widget, o exclui da página. Se você removeu um com configurações próprias (nota, feed,
  widget conectado), **Concluir** mostra o nome e pede confirmação antes de excluir.
- **Adicionar widget** abre a galeria. Os widgets do Resumo vêm primeiro e indicam **Já na página** quando há um; é
  possível adicioná-lo de novo. Uma página comporta até 40 widgets, contando esses.
- **Editar**, no menu de um widget com opções, salva assim que você confirma o diálogo; o **Cancelar** da página não
  desfaz.
- **Restaurar padrão** volta à organização pronta e traz de volta os widgets do Resumo removidos, mantendo os demais.

Fora do **Personalizar**, o menu `⋯` dos seus widgets continua editando, movendo ou removendo na hora, com confirmação
antes de remover.

Cada página tem sua própria organização, salva no servidor e compartilhada entre os dispositivos. Widgets adicionados
depois, inclusive por uma proposta de agente aprovada, aparecem sem precisar editar. Se a organização for alterada em
outro lugar durante a edição, o Homora avisa: clique em **Concluir** novamente para substituir, ou em **Cancelar** para
vê-la.

**No celular**, o Resumo é uma coluna com ordem própria, que começa pelo que precisa de atenção. Ali, **Personalizar**
sobe, desce, edita, remove e adiciona widgets; os tamanhos são ajustados em uma tela maior. Entre 768 e 1023 px, um widget ocupa metade ou
toda a largura.

Por padrão, o Resumo começa com os fixados, as contagens por estado e o que precisa de atenção. Selecione uma contagem para abrir Serviços na página atual com apenas esse filtro. **Todos** limpa os filtros. No celular, toque no estado com o × para limpar a seleção. Em Serviços, os fixados saem do topo enquanto você filtra.

## Manutenção

Em **Monitoramento → Manutenção** (`/maintenance`), escolha um serviço e clique em **Agendar manutenção**. As janelas aparecem como abertas agora ou agendadas, onde podem ser
encerradas ou canceladas. Com uma janela aberta, as verificações continuam, mas o serviço não abre incidente nem envia
alerta.

![Visão Manutenção](../../screenshots/maintenance.png)

Com uma janela aberta ou agendada, a tela também desenha uma **Linha do tempo** das próximas 24 horas ou 7 dias, com
uma linha por serviço e um marcador do momento atual. Escolher uma linha abre o serviço.

## Precisa de atenção

Quando há serviços fora do ar, **Precisa de atenção** os agrupa pelo que provavelmente têm em comum, sempre como causa
_provável_. Sob cada causa, uma árvore mostra o que ela alcança. Com uma conexão Proxmox legível, os serviços vinculados
ficam sob seu host e guest, cada um com o estado informado pelo inventário. Sem Proxmox, sem vínculo ou quando o
inventário não pode ser lido, os serviços ficam diretamente sob a causa.

Na Home, cada causa mostra os nomes dos serviços afetados. Abra a causa para ver a árvore e as
ações de reconhecer e silenciar.

## A pílula de saúde

A pílula, no cabeçalho de todas as páginas, responde "está tudo certo?" de relance: um ponto colorido e poucas palavras (**Tudo certo**, **2 problemas**, **Monitoramento parcial**, **Sem dados** ou **Sem medição**). No celular ela se reduz ao ponto e ao número de problemas (um sinal de confirmação quando está tudo bem, um ponto de interrogação quando o estado é desconhecido). Quando o total mistura serviços fora do ar, sondas fora do ar e serviços lentos, o painel diz quantos são de cada tipo. Ao selecioná-la, abre um painel com os serviços fora do ar e há quanto tempo, a disponibilidade média, os incidentes da semana, o tempo médio de recuperação e a meta de disponibilidade, além das **causas prováveis**: o que os serviços provavelmente têm em comum (um convidado parado ou host offline do Proxmox, o mesmo erro começando em até dez minutos ou um endereço que não responde). Cada causa pode ser **reconhecida** ou **silenciada por 1 h**; isso só silencia o Homora, sem alterar verificações, incidentes ou notificações. Quando a maioria das verificações falha pelo mesmo motivo, a pílula diz **Sem medição**, e os cartões, abas e contagens afetados mostram **Sem medição** em vez de fora do ar.

No painel, **Precisa de atenção** vem antes dos números. Ao final, os serviços aparecem como pequenas janelas agrupadas pelo nome do estado e pela quantidade (acima de 40 em um estado, o restante é contado). Se a página deixar de receber estados do Homora, um aviso informa de quando eles são e oferece **Tentar novamente**, e a pílula diz **Desatualizado**. Nas telas grandes, as contagens das visões na lateral também incluem as sondas, e a lateral informa quantas são.

## Navegação e organização

Use a busca ou `Ctrl K` para localizar serviços e configurações. Os filtros ajudam a encontrar itens fora do ar, degradados ou favoritos — em Serviços, o botão **Filtros** reúne estado, grupo, tag e favoritos em um menu pesquisável com chips removíveis e **Limpar tudo**. Ao voltar para o Início depois de uma hora ou mais fora, quando há incidentes abertos, manutenções ou propostas de agentes aguardando, um card dispensável **Enquanto você esteve fora** resume o que precisa de atenção com atalhos diretos. A página e os filtros fazem parte do endereço: um favorito ou um link compartilhado abre a mesma visão, e eles continuam escolhidos ao passar entre Início e Serviços. Em telas largas, quando há um Proxmox conectado, a lista **Hosts** na lateral mostra cada nó com seu estado e quantos cartões rodam nele; selecioná-lo mostra os cartões daquele nó. O sino mostra eventos de indisponibilidade e recuperação. Páginas separam conjuntos de serviços; grupos organizam os cartões dentro de cada página. No Resumo e em Serviços, as páginas ficam em uma barra própria abaixo do cabeçalho, com a contagem de serviços e quantos estão fora do ar; o botão de lista no fim da barra abre **Todas as páginas** (uma folha na parte de baixo no celular), com busca quando há mais de seis páginas, um menu `⋯` por página e o botão **Adicionar página**.

Em **Serviços → Organizar** (no celular, dentro de **Opções**), adicione, edite, mova ou remova cartões e grupos. É possível alterar a quantidade de colunas e a disposição. A pílula e a navegação por grupos continuam visíveis durante a organização, e um aviso informa quando a ordem exibida é a salva, e não a de **Problemas primeiro**. Os cartões podem ser exibidos em diferentes layouts; as visualizações de host e mapa ajudam a entender relações entre serviços e infraestrutura.

O **Mapa de serviços** é somente leitura para a sua infraestrutura e responde, em ordem: está tudo bem, onde está o problema, o que depende dele e como resolver os serviços sem host. A barra tem busca (`/` foca, `Esc` limpa), os filtros **Todos**, **Problemas** e **Sem vínculo** com contagem, **Agrupar por** host ou grupo, **Conexões** (as setas das dependências, lembrado no navegador) e **Recolher saudáveis**, que usa a mesma preferência de Serviços. Cada nó e guest mostra o estado por escrito, um resumo de saúde e medidores de CPU, RAM e disco quando o Proxmox os informa; um medidor ausente é omitido, nunca desenhado como 0 %. **Problemas** recolhe e esmaece o que está saudável sem remover nada, e o painel lateral de um serviço com falha mostra **Precisa de atenção** (motivo, há quanto tempo e por quê), onde ele roda, por onde é alcançado e ações apenas de leitura. Em **Sem vínculo**, **Buscar correspondências** mostra sugestões com a força e a evidência, **Vincular N sugeridas** vincula só as fortes e permite desfazer, e **Marcar como externo** separa serviços que não rodam em nenhum guest (nuvem, VPN). Nada disso reinicia guests nem altera o Proxmox; o zoom (de 35 % a 160 %, pelos botões ou com **Ctrl**, **Cmd** no Mac, e a roda, o que inclui o gesto de pinça no touchpad), **Ajustar** e o minimapa (exibido quando parte do mapa está fora da tela) ajudam a navegar; ao abrir, o mapa se ajusta entre 60 % e 120 %. Apontar ou selecionar um serviço destaca as conexões diretas; a seta fica vermelha e tracejada quando a dependência está fora do ar. A visão **Host** mostra a latência mais recente e um botão de lápis para editar cada serviço.

### Atalhos com o botão direito

Clique com o botão direito em um cartão de serviço (toque longo no celular, ou a tecla de menu de contexto) para abri-lo,
copiar o endereço, ver os detalhes, editá-lo ou movê-lo para outro grupo. Clique com o botão direito no nome de um grupo
para movê-lo para cima ou para baixo e, em um grupo que você criou, renomeá-lo ou removê-lo (a remoção só aparece
enquanto o grupo está vazio). Cada atalho também existe em outro lugar da página, então nada depende do botão direito.

### Organizar e conectar no mapa

- **Mover caixas.** Arraste um host ou grupo pelo cabeçalho, ou foque a alça dele e use as setas do teclado (com
  **Shift**, passos maiores). **Desfazer movimento** (ou **Ctrl/Cmd Z**) volta um passo e **Organizar** retorna à
  disposição automática. As posições ficam salvas somente neste navegador, separadas por **Host** e **Grupo**: não
  entram em backups nem em exportações. Uma caixa nova aparece abaixo das que você arrumou. Uma caixa que cresce, por
  exemplo ao expandir um guest, pode sobrepor a vizinha até você movê-la.
- **Registrar uma dependência.** Arraste o **+** na borda de um serviço até o serviço do qual ele depende. Clicar no
  **+**, ou em **Adicionar dependência** nos detalhes, permite escolher o segundo serviço com um clique ou pelo teclado.
- **Atalhos.** Clique com o botão direito em um serviço (toque longo, ou a tecla de menu de contexto) para abri-lo,
  copiar o endereço, ver os detalhes, adicionar uma dependência ou editar. **Novo serviço** fica no topo do mapa.
- **Detalhes.** O painel tem duas abas: **Visão geral** e **Dependências**.

Sem conexão de hosts, o mapa abre agrupado pelos seus grupos. No celular ele não pode ser organizado nem alterado.

![Mapa de serviços com um serviço fora do ar](../../screenshots/host-map-problem.png)

### Visões de alta densidade

Em **Exibição** há também a **Grade de status** e a **Tabela**. São escolhas deste navegador, como as outras, e não
mudam o Modo TV nem os aplicativos de celular e relógio. Filtros, tags, favoritos e busca valem para elas;
**Organizar** mostra as linhas de sempre.

- **Grade de status** mantém seus grupos e a ordem e coloca em cada linha quantas células couberem na tela, seja qual for
  a quantidade de colunas do grupo. O título do grupo diz quantos serviços estão fora do ar ou lentos. Essas células têm
  uma borda além da palavra, e manutenção tem borda tracejada; o estado está sempre escrito, nunca só na cor.
- **Tabela** mostra os serviços da página atual em uma lista única com a coluna **Grupo**, na ordem dos grupos e cartões
  até você ordenar. Clique no título de uma coluna para ordem crescente, depois decrescente, depois voltar à sua ordem;
  serviços sem valor ficam no fim e empates seguem o nome. **Colunas** oculta ou reordena grupo, latência,
  disponibilidade e última verificação, e restaura o padrão. Nome e estado sempre aparecem, e o nome fica parado quando a
  tabela rola para o lado.
- O botão `i` de um serviço abre os mesmos detalhes; ao fechar, o foco volta para ele. Quando os estados não podem ser
  atualizados, os últimos conhecidos aparecem como **desatualizado**.

## Paleta de comandos

Pressione `Ctrl K` (`⌘ K` no macOS) ou `/` em qualquer tela.

- Digite parte do nome, apelido do link curto, grupo, descrição ou host. A busca tolera acentos e letras faltando.
- Filtre com prefixos: `status:down` (também `fora`, `indisponível`, `disponível`, `up`, `online`, `unknown`) e `grupo:Mídia` ou `grupo:"Ferramentas"`.
  Comece com `>` para listar só comandos, ou `@` para buscar só no inventário. Com o campo vazio, esses filtros
  aparecem como botões logo abaixo.
- Ordene por **Relevância**, **Nome** ou **Status** no menu abaixo do campo.
- `Enter` abre o serviço; `Shift Enter` vai ao cartão; `Alt Enter` copia o endereço. Serviços no ar mostram a última
  latência.
- **Ações de um serviço:** pressione `→` ou `Tab` sobre ele, ou use o botão `⋯`, para abrir em nova aba ou nesta,
  copiar o endereço, ver detalhes e histórico, ir ao cartão, editar, agendar manutenção, fixar no Início ou reconhecer
  a queda. Fixar e reconhecer oferecem **Desfazer**; a paleta nunca exclui. `Escape`, `Backspace` com o campo vazio ou
  **Voltar** retornam à busca.
- **Comandos:** ir a qualquer tela ou ferramenta; mudar visualização, tema, página ou idioma; ver os atalhos ou sair.
  Subseções de Configurações e da Conta aparecem ao digitar, também por palavras relacionadas, como "senha" ou
  "exportar".
- A partir de dois caracteres, ela também encontra equipamentos do inventário, integrações, sondas, heartbeats,
  agentes, runbooks e soluções registradas. Uma integração ou um agente abre os detalhes; uma sonda ou um heartbeat
  fica destacado na lista. Se parte da busca não puder ser carregada, a paleta avisa.
- Com o campo vazio, são listados os cinco últimos serviços e comandos usados neste navegador.

## Busca na web e IA

Em **Conta → Preferências**, ative separadamente **Busca na web** ou **Perguntar a uma IA**. Ambas vêm desativadas e as preferências ficam somente neste navegador. Ao digitar na paleta, escolha a ação com o nome do buscador ou serviço de IA para abrir uma nova aba. A IA preferida aparece primeiro; as opções são ChatGPT, Claude, v0 e Scira.

Somente o texto livre é incluído na URL, sem os filtros de status e grupo ou dados acrescentados automaticamente pelo Homora. O serviço externo recebe o texto, e a URL pode ficar no histórico ou em outros registros: evite digitar segredos. Pode ser necessário entrar no serviço ou enviar a pergunta preenchida manualmente. Esse atalho não conecta a IA ao Homora nem ao servidor MCP.

## Detalhes e widgets

Abra os detalhes de um serviço para consultar verificações, latência e histórico. Quando um host fora do ar ou um guest parado explica a falha, o painel informa a causa, quantos serviços foram afetados e leva ao mapa. Em um cartão sem monitoramento por falta de permissão, **Revisar a permissão de monitoramento** abre o formulário na aba **Acesso**; endereços de loopback são explicados, pois não podem ser autorizados. Históricos curtos são identificados, e a página do serviço informa quanto tempo foi realmente medido. Marque serviços como favoritos para acessá-los com facilidade. Widgets de página exibem informações como relógio e dados de integrações; widgets de cartão aparecem junto ao serviço.

O widget **Agenda de manutenção** mostra janelas em andamento e futuras no fuso escolhido em [Data e hora](appearance.md#data-e-hora). Escolha um horizonte de 24 horas, 7 dias ou 30 dias, até 10 linhas e filtros opcionais por página e grupo. Janelas em andamento aparecem independentemente de quando começaram. Seleções renomeadas ou removidas permanecem no editor para atualização e não passam a incluir tudo. Falhas de atualização são distintas de uma agenda vazia, e leituras anteriores são identificadas como desatualizadas. Sem filtros, sondas independentes também podem aparecer; selecioná-las abre o gerenciamento de sondas.

No celular, uma barra flutuante em todas as páginas abre **Início**, **Serviços** e **Agentes**; **Mais** reúne
**Manutenção**, **Mapa**, **Sondas**, **Integrações**, **Atividade**, **Configurações** e **Novo serviço**. O menu da
conta fica no cabeçalho. Pressione `?` para consultar os atalhos disponíveis.

[Leia a referência completa do dashboard em inglês](/user-guide/dashboard).

### Widgets em Serviços

A partir de 1280 px, os widgets da página (menos os próprios do Resumo) ficam no topo da coluna direita de Serviços. Selecionar um serviço mostra os
detalhes no lugar deles, e **Voltar aos widgets** retorna. Ocultar o painel de widgets na lateral os leva para cima dos
grupos, que é onde ficam nas telas menores, em uma seção inicialmente recolhida (a escolha fica neste navegador). No
celular, o bloco **Adicionar widget** aparece em **Organizar**. No Resumo, o tamanho é ajustado em **Personalizar**; em
Serviços, um widget largo ocupa duas colunas acima dos grupos quando há espaço.

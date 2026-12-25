# Aparência e personalização

O Homora oferece temas claro e escuro, idioma inglês ou português brasileiro e opções de personalização do dashboard. O que este navegador guarda fica em **Conta → Preferências**. A cor, o fundo e os temas, compartilhados por todos os dispositivos, ficam em **Configurações → Visual**.

![Configurações de aparência](../../screenshots/settings-appearance.png)

Nas configurações, ajuste cores, imagem de fundo, transparência e CSS personalizado conforme necessário. Páginas e grupos ajudam a organizar o conteúdo; a barra superior e os atalhos também podem ser configurados.

Em **Conta → Preferências**, escolha o estilo **Clássico** ou **Linear**. O Linear usa cantos mais retos e superfícies mais planas nos temas claro e escuro. Essa escolha fica salva neste navegador.

**Movimento** fica em **Padrão** (segue o aparelho) ou **Reduzido** (mostra o quadro final, sem animação), neste navegador. Ao entrar, a marca acende enquanto a sessão é verificada; em seguida o painel chega e as janelas decorativas do resumo acendem. Isso acontece uma vez por entrada nesta aba, e a Home pode ser usada assim que a sessão responde. As janelas não indicam se um serviço está no ar.

## Claro e escuro

Cada navegador escolhe **Claro**, **Escuro**, **Sistema** (segue o dispositivo; é o padrão) ou **Por horário**, com os horários em que o claro e o escuro começam. O horário usa o relógio e o fuso do navegador, acompanha o horário de verão e se atualiza quando o computador volta da suspensão. O botão de contraste troca manualmente: no modo Sistema, até o dispositivo mudar; no modo Por horário, até a próxima troca programada. No modo Por horário, o atalho informa quando o tema temporário termina e confirma a troca com um aviso breve. Use o atalho de novo para voltar à programação antes da hora. As Preferências mostram o tema temporário enquanto ele estiver ativo.

## Data e hora

**Conta → Preferências** define como este navegador escreve as datas:

- **Ordem da data:** **Automático** segue o idioma, ou escolha dia/mês/ano, mês/dia/ano ou ano-mês-dia. Os nomes dos
  meses continuam no idioma da interface.
- **Formato da hora:** automático, 12 ou 24 horas.
- **Fuso horário:** o do navegador por padrão. O fuso escolhido vale para os horários, para o agrupamento do histórico
  por dia e para os campos de data de manutenção e heartbeats.

Widgets, regras de alerta e heartbeats com fuso próprio continuam com ele. Os campos de data nativos são desenhados
pelo navegador, então a ordem deles não muda. O claro e escuro por horário, as agendas do modo TV e os apps de celular
e relógio seguem o aparelho, e as notificações não mudam.

## Estúdio de temas

![O Estúdio de temas com a prévia ao vivo](../../screenshots/theme-studio.png)

Abra em **Configurações → Visual** ou pela paleta de comandos (`Ctrl/⌘ K`, **Abrir o Estúdio de temas**). Ele edita a aparência compartilhada por todos os dispositivos, com prévia da sua página atual e de exemplos fictícios (grade cheia, widgets, um incidente e um estado vazio), no claro ou no escuro, comparando com o que está salvo.

- **Cores:** destaque (predefinido ou HEX) e fundo da página (predefinido ou um gradiente de duas cores por tema).
- **Superfícies e forma:** tom das superfícies, força das bordas, cantos e espaçamento. Cores de status, anéis de foco e o tamanho dos controles não mudam. O estilo Linear mantém os próprios cantos retos.
- **Cartões:** transparência, desfoque e intensidade do desfoque.
- **Papel de parede:** envio, escurecimento e posição. O arquivo enviado fica separado até você salvar; se nunca for salvo, é removido depois de um dia.
- **Somente neste navegador:** o modo claro ou escuro, que vale na hora e não faz parte do rascunho.

Nada muda antes de **Salvar para todos os dispositivos**. **Desfazer** e **Refazer** agem no rascunho, **Voltar o rascunho ao padrão** recupera a aparência original (ainda só como rascunho) e fechar com alterações pendentes pede confirmação. Se outro dispositivo salvar durante a edição, o Homora mantém o seu rascunho e pergunta se você quer mantê-lo ou carregar a versão nova. Uma combinação difícil de ler não é salva; **Aplicar um ajuste legível** propõe a menor correção. O texto precisa de contraste 4,5:1 nos cartões e na página, o destaque 3:1 nos cartões, e as cores de status 4,5:1 nos cartões e 3:1 na página.

## Catálogo de temas

A seção **Temas** do Estúdio guarda as aparências desta instalação: a própria, os temas oficiais que vêm com o Homora e os que você criar ou importar. Nada é buscado na internet.

- Busque pelo nome, marque favoritos (guardados neste navegador), **Aplicar** um tema a todos os dispositivos ou **Editar** um deles. Um tema fora de uso pode ser editado sem mudar nenhuma tela.
- Temas oficiais não mudam: duplique um deles, ou edite-o enquanto está aplicado e use **Salvar como novo tema**.
- **Excluir** pergunta o que entra no lugar de um tema em uso. As imagens são mantidas.
- Com um tema em uso, salvar o formulário de aparência nas configurações substitui o tema pela aparência própria da instalação. O tema continua no catálogo.

### Arquivos de tema

**Exportar** mostra o conteúdo exato antes do download: só aparência, nunca serviços, endereços, credenciais, localização ou preferências do navegador. A imagem de fundo e o CSS personalizado entram apenas se você marcar. Um arquivo de tema não é um backup.

**Importar** lê um arquivo `.json` de até 4 MB e mostra a prévia nos dois temas. Nada é aplicado: você ganha uma cópia separada no catálogo, com outro nome se preciso. A imagem é decodificada e recodificada como qualquer envio.

O CSS de um arquivo de tema é tratado como não confiável. Ele aparece como texto, fica guardado com o tema e **nunca é executado** ao importar, pré-visualizar ou aplicar. Para usá-lo, abra **Revisar CSS**, compare com o CSS personalizado atual, marque o consentimento e ative. Isso substitui o CSS personalizado de toda a instalação; o modo seguro (`?safe=1`) continua funcionando. CSS que viola as regras fica de fora.

## Aparência por página

No Estúdio de temas, **O que você está editando** também lista as suas páginas. Uma página parte do padrão da instalação ou de um tema salvo e guarda só os campos que você muda nela; o restante continua seguindo a base, inclusive mudanças futuras. A lista no topo mostra cada campo, de onde vem o valor e um botão para voltar ao herdado. **Copiar de outra página** traz as mudanças de outra página e **Voltar a seguir a instalação** limpa a página. O Homora não duplica páginas, então copiar é o caminho para duas páginas ficarem iguais.

A aparência da página vale no Resumo, em Serviços e no Modo TV. Configurações e as outras telas usam a da instalação. Renomear ou reordenar a página mantém a aparência; excluir a página a remove. Um salvamento que deixaria uma página difícil de ler é recusado e nomeia a página; se uma página ficar ilegível por outro caminho, ela mostra a aparência da instalação até ser corrigida. O CSS personalizado nunca é por página.

## Papéis de parede e agenda

**Configurações → Visual → Papéis de parede e agenda** guarda uma biblioteca de imagens e troca o fundo sozinho. Adicione arquivos JPEG, PNG ou WebP (até 2 MB cada), dê nomes, reordene e veja onde cada um é usado. Uma imagem mostrada por uma aparência, tema, página ou agenda não pode ser excluída. O fundo que você já tinha está na biblioteca. O Estúdio de temas também escolhe dela.

Uma agenda é uma lista ordenada de regras; **vale a primeira que se aplicar**. Há uma para a instalação e, se quiser, uma por página. Uma página sem agenda própria mantém a própria imagem, se tiver, e senão segue a instalação.

| Regra          | Quando se aplica                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------- |
| Sempre         | a qualquer momento                                                                              |
| Horário        | do início até pouco antes do fim, nos dias da semana escolhidos; pode atravessar a meia-noite   |
| Dia ou noite   | pelas horas de luz que você define, ou por uma leitura atual do clima que diga se é dia         |
| Estação do ano | estações meteorológicas (começam em 1º de março, junho, setembro e dezembro), no seu hemisfério |
| Clima          | céu limpo, nublado, nevoeiro, chuva, neve ou tempestade                                         |

Uma regra pode alternar até 10 imagens, no máximo a cada 5 minutos. Quando nenhuma regra se aplica, aparece a imagem reserva escolhida, ou o fundo da própria aparência. O editor diz qual regra vale agora, por quê e quando é a próxima troca prevista.

- **Horário:** as regras seguem o relógio do aparelho que as mostra ou um fuso fixo, com horário de verão. Faixas de horário duram pelo menos 5 minutos.
- **Clima:** o Homora não faz nenhuma requisição nova nem pede localização. Ele usa o que um widget de clima já consultou na última hora; mantenha esse widget numa página aberta. Sem leitura recente, as regras de clima são ignoradas. As leituras não sobrevivem a um reinício do servidor.
- **Leitura:** cada imagem, inclusive a reserva, é verificada sobre a aparência ao salvar. Se uma mudança posterior de cores tornar uma imagem ilegível, ou se ela não carregar, aparece a próxima que funcionar. Imagens muito escuras ou muito claras podem continuar ilegíveis mesmo com o escurecimento máximo: o editor diz qual é antes de salvar.
- As regras são avaliadas no navegador enquanto a tela está visível e retomadas logo após a suspensão. Não há animação entre imagens. O escurecimento do Modo TV continua independente.

Agendas e imagens fazem parte do backup do banco, não da exportação de configuração nem dos arquivos de tema.

Se o CSS personalizado dificultar o acesso à interface, use o modo seguro descrito no guia completo. Antes de alterar a aparência de uma instalação compartilhada, lembre-se de que configurações do servidor podem afetar outros dispositivos.

[Leia o guia completo de aparência em inglês](/user-guide/appearance).

## Biblioteca de ícones

**Configurações → Visual → Biblioteca de ícones** guarda seus próprios ícones no servidor. Envie arquivos PNG, JPEG,
WebP ou SVG, um ou vários, ou um pacote ZIP. A mesma biblioteca abre pela busca de ícones de um cartão (**Enviar e
gerenciar ícones**), e os ícones enviados aparecem ali em **Seus ícones**.

- Antes de qualquer coisa ser adicionada você vê cada arquivo: novo, a mesma imagem de um ícone que já existe (fica uma
  só), nome já em uso (renomeie para adicionar) ou recusado, com o motivo. Só o que você escolher é adicionado, tudo de
  uma vez ou nada.
- Limites: 100 ícones e 6 MB por envio, 512 KB por arquivo (200 KB para SVG), 500 ícones na biblioteca.
- Cada imagem é guardada como imagem estática de no máximo 256 pixels, sem metadados. Um SVG é desenhado uma vez como
  imagem e o arquivo é descartado; um SVG com scripts, animação, conteúdo embutido ou referência a algo fora dele é
  recusado. Imagens animadas, entradas criptografadas, links, caminhos que saem do pacote e compactados dentro do ZIP
  são recusados.
- **Trocar** mostra quais cartões usam o ícone. Uma nova imagem muda todos; para mudar só um, escolha-o e salve uma
  cópia. **Remover** pergunta o que esses cartões passam a mostrar: outro ícone seu ou a inicial.

Ícones enviados não vão para o celular nem para o relógio, que mostram a inicial do cartão. A exportação de
configuração os identifica pelo conteúdo da imagem: ao importar onde a mesma imagem está na biblioteca, a ligação é
refeita; senão a importação avisa e o cartão mostra a inicial. Ao migrar entre instalações, envie os ícones primeiro.

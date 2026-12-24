# Modo TV

O Modo TV mostra o seu painel em tela cheia em um tablet de parede, um monitor ou o navegador de uma
televisão. Ele alterna entre telas, avisa sobre incidentes e continua funcionando sem ninguém por
perto. Não depende de integração, Proxmox ou agente.

> **Use apenas em dispositivos confiáveis.** O Modo TV usa a sua sessão autenticada. Quem controlar o
> navegador pode sair da apresentação e acessar as telas de administração. O que o Modo TV esconde não
> é uma permissão da conta. Não o use em um aparelho que visitantes possam operar e veja
> [Conta e segurança](accounts-and-security.md).

![Escolha do que apresentar](../../screenshots/tv-picker.png)

As imagens desta página mostram a interface em inglês, com dados sintéticos.

## Início rápido

1. Entre no aparelho que vai exibir o painel e abra o **Modo TV** pelo menu da conta, pela paleta de
   comandos, em **Configurações → Modo TV** ou pelo endereço `/tv`.
2. Escolha uma predefinição. Ela começa na hora.
3. Aperte `F` para tela cheia.

Para mostrar uma página do Início por um momento, abra o menu da página e escolha **Apresentar na
TV**. Essa apresentação não é salva e uma troca de perfil agendada não a substitui.

Uma página exibida na TV usa a própria [aparência](appearance.md#aparência-por-página); as outras telas, os
incidentes e a tela de descanso usam a da instalação. O escurecimento noturno é aplicado por cima.

## Predefinições

| Predefinição  | Telas (segundos)                                                                           |
| ------------- | ------------------------------------------------------------------------------------------ |
| Operações     | Visão geral 30, Serviços 30, Infraestrutura 20, Monitoramento 20, Mapa 30, Manutenção 15   |
| Ambiente      | Relógio fixo, data e resumo da saúde, com seus widgets de calendário e clima, se existirem |
| Visão geral   | Visão geral 30, Serviços 30, Incidentes ativos 15 (só quando houver), Manutenção 15        |
| Personalizado | Você escolhe                                                                               |

Uma tela sem nada para mostrar, como Infraestrutura sem hosts ligados, é pulada.

![Uma apresentação com a faixa de incidentes](../../screenshots/tv-services.png)

## Perfis

Uma predefinição é um rascunho: as mudanças valem só para a apresentação atual. **Salvar como perfil**
a guarda. Mudanças em um perfil salvo são gravadas conforme você as faz. No menu do perfil dá para
renomear, duplicar, exportar, redefinir, excluir ou marcar como preferido; o preferido aparece
primeiro e nada começa sozinho.

Perfis e agendamento ficam **neste navegador**, separados por instalação do Homora e por conta, até
20 perfis. Eles não são sincronizados e não entram no backup nem na exportação de configuração do
Homora. Limpar os dados do navegador os apaga.

**Exportar** grava um arquivo JSON com os perfis; **Importar** mostra uma prévia e nada é gravado até
você confirmar. O arquivo guarda ajustes e nomes de páginas, grupos e serviços, não os dados deles,
mas trate esses nomes como privados. O agendamento não é exportado. Ao importar em outra instalação,
associe cada referência ao que existe lá; as não associadas não mostram nada. O modo Técnico só é
mantido se você pedir durante a importação.

## Telas e tempos

Abra os ajustes com `S` ou pela barra de controles.

- Cada tela dura de 5 segundos a 30 minutos. Reordene, duplique, desligue, pré-visualize ou remova
  itens e adicione páginas do Início como telas.
- Uma tela grande demais é dividida em páginas (padrão), rolada automaticamente ou reduzida sem
  perder a leitura.
- As transições são esmaecer, instantânea ou deslizar. A preferência por menos movimento as remove.

## Controles

A barra de controles aparece quando você mexe o mouse, toca ou aperta uma tecla e some depois de 5
segundos.

| Tecla    | Ação                                                      |
| -------- | --------------------------------------------------------- |
| `←` `→`  | Tela anterior ou próxima                                  |
| `Espaço` | Pausar ou retomar                                         |
| `1`–`9`  | Ir para uma tela                                          |
| `F`      | Tela cheia                                                |
| `S`      | Ajustes                                                   |
| `?`      | Ajuda                                                     |
| `Esc`    | Fechar um diálogo, sair da tela cheia e depois do Modo TV |

Controles remotos que se comportam como teclado usam as mesmas teclas. Em telas de toque, use a barra
de controles; não há gesto de deslizar.

## Incidentes

Por padrão, serviços fora do ar e incidentes relatados à mão aparecem em uma **faixa discreta**
enquanto a sequência continua. Não há som, erro técnico nem QR code.

Na aba **Incidentes** você pode desligá-los, interromper por 30 segundos, interromper até a
recuperação ou interromper brevemente e manter a faixa. Também dá para limitar a favoritos, serviços
ou grupos escolhidos; incluir serviços lentos; exigir uma duração mínima; restringir a horários do
dia; e incluir serviços em manutenção. Uma recuperação só é anunciada quando dados novos a confirmam.
Voltar à sequência durante uma interrupção não reconhece nada no Homora.

Os **sons** vêm desligados. Ligados, permitem ajustar o volume, testar, incluir recuperações e definir
um intervalo entre sons. Navegadores costumam bloquear som até alguém interagir com a página; o Modo
TV então mostra **Permitir som**. Problemas já abertos quando a apresentação começa não tocam som.

Um **QR code** para a página do serviço é opcional. Como ele coloca um endereço na tela, só aparece no
modo Técnico com endereços marcados. O telefone precisa entrar.

## Privacidade

![A aba de privacidade](../../screenshots/tv-privacy.png)

| Modo                   | Mostra                                                             |
| ---------------------- | ------------------------------------------------------------------ |
| Compartilhado (padrão) | Nomes e indicadores; sem endereços, erros, notas ou nomes internos |
| Técnico                | Também os detalhes que você marcar um a um                         |
| Discreto               | Só totais, a menos que você peça os nomes                          |

Dá para mostrar apenas algumas páginas, deixar grupos e serviços de fora e dar outro nome a um serviço
na tela. Widgets de página que possam revelar algo (notas, feeds, IP público, links rápidos,
contêineres, integrações e tudo que o Homora não conhece) ficam escondidos até o modo Técnico
permitir. Propostas de agentes, widgets de capacidade e o de referências de conectividade nunca são
apresentados.

Esses filtros mudam o que é desenhado. O navegador continua com uma sessão de administrador que pode
ler tudo. A tela de ajustes lista os nomes reais: configure longe de visitantes.

## Agendamento

**Agendamento**, na escolha de perfis, troca o perfil, escurece a tela, silencia os sons ou mostra um
relógio de **descanso visual** nos dias e horários escolhidos. As quatro coisas são independentes. Um
intervalo que termina antes de começar atravessa a meia-noite, os horários seguem o relógio do
aparelho e, quando duas regras do mesmo tipo se sobrepõem, vale a primeira. O agendamento só vale
depois que alguém inicia uma apresentação; ele nunca abre uma. A próxima mudança aparece na tela.

## Funcionamento sem supervisão

- Os dados são lidos a cada 30 segundos. Se ficarem com mais de 90 segundos, ou se o Homora não
  responder, a tela avisa, com o horário da última atualização, e tenta de novo com pausas
  crescentes.
- Depois de o aparelho suspender ou perder a rede, a leitura é refeita na hora.
- Quando a sessão expira, o painel é retirado e aparece a tela de entrada. Depois de entrar, o Modo TV
  pergunta qual perfil apresentar.

**Manter a tela ligada** usa o bloqueio de suspensão do navegador. Precisa de HTTPS ou `localhost` e
de um navegador compatível; o Modo TV avisa quando não consegue. Ele não controla energia, brilho nem
a televisão. Configure o aparelho para não suspender.

**Deslocar levemente a imagem** e o escurecimento podem reduzir a retenção de imagem, mas nada garante
que o painel não sofra burn-in. Em telas OLED, use também o descanso visual e as proteções da própria
tela.

### Iniciar junto com o aparelho

O Homora não abre o navegador. Use o modo quiosque ou as opções de inicialização do aparelho para
abrir `https://<seu-homora>/tv` e, depois de entrar, escolha o perfil. Um perfil é sempre iniciado
por uma pessoa, então um aparelho reiniciado espera na escolha.

## Limites do navegador e recuperação

- Use uma versão atual do Chromium, Firefox ou Safari. Navegadores de televisão variam; tela cheia,
  bloqueio de suspensão e som podem não existir. O Modo TV continua funcionando sem eles.
- Não há aparelho pareado somente leitura, controle remoto por outro dispositivo nem aplicativo nativo
  para TV.
- **Tela em branco ou antiga:** confira a rede do aparelho e recarregue a página.
- **Os perfis sumiram:** os dados do navegador foram apagados ou outra conta entrou. Importe um
  arquivo exportado.
- **"Salvos por um Homora mais novo":** os perfis vieram de uma versão mais nova. Eles ficam
  intocados; atualize o Homora para usá-los.
- **Perfis ilegíveis:** o Modo TV guarda uma cópia no armazenamento do navegador e começa vazio.

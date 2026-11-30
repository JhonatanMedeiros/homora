# Apps de celular e relógio

O Homora tem dois apps Android pequenos que respondem uma pergunta: meus serviços estão no ar? Eles são **somente
leitura** e não estão em nenhuma loja: você mesmo instala os arquivos APK.

| App                              | Mostra                                                                                   |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| Celular (Android)                | Lista de serviços com o estado e três widgets de tela inicial (lista, resumo e compacto) |
| Relógio (Wear OS 3 ou mais novo) | Lista de serviços, um bloco (tile) e uma complicação no mostrador                        |

## Antes de começar

- Uma versão do Homora que tenha **Configurações › Dispositivos**.
- Um endereço **HTTPS** do servidor que o celular e o relógio alcancem, com um certificado em que o Android já confie.
  HTTP puro e certificados autoassinados são recusados. Veja [implantação](deployment.md); um endereço alcançável não
  torna, por si só, uma instalação segura para exposição.

## O que um token de dispositivo lê

Um token lê, sem poder alterar, os nomes dos serviços, o estado (inclusive os lentos), manutenções e incidentes em
andamento, grupos, favoritos, ícones e os **endereços** de cada card e dos links extras. Ele não lê endereços de
verificação, configurações de verificação, detalhes de falha, descrições nem senhas, e um usuário ou senha escrito dentro
de um endereço é removido.

Todo token recebe isso, inclusive os criados antes de os endereços serem incluídos. Quem tiver um token fica sabendo o que
você executa e onde: se um celular ou relógio for perdido, revogue o token em **Configurações › Dispositivos**. Os apps
atuais mostram nomes e estado; os demais dados são para as próximas funções.

## Instalar

Uma [release](https://github.com/JhonatanMedeiros/homora/releases) pode incluir dois arquivos,
`homora-phone-<versão>.apk` (celulares ARM de 64 bits) e `homora-watch-<versão>.apk`. Nas releases sem eles, instale
[compilando os apps](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md) (em inglês).

- **Celular:** baixe o arquivo do celular no próprio aparelho, abra-o e permita a instalação quando o Android pedir.
- **Relógio:** ative a depuração sem fio no relógio e instale o arquivo do relógio a partir de um computador com
  `adb install -r homora-watch-<versão>.apk`.

Para atualizar, instale o arquivo novo por cima do app atual; a conexão é mantida. Uma ferramenta que acompanha releases
do GitHub, como o Obtainium, pode avisar de versões novas. O Android recusa uma atualização assinada com outra chave: se
você instalou uma compilação própria, desinstale-a uma vez, do celular e do relógio, e conecte de novo.

## Conectar

1. No Homora, abra **Configurações › Dispositivos**, dê um nome ao aparelho e selecione **Criar token**. O token e o QR
   code dele são mostrados uma única vez. O código só aparece com o Homora aberto por HTTPS.
2. No app do celular, toque em **Ler QR code** e aponte para a tela. Sem o código, digite o endereço do servidor, cole o
   token e selecione **Conectar**.
3. Com o relógio pareado e o app instalado, o celular envia a conexão sozinho. **Enviar ao relógio** envia de novo. Também
   é possível digitar os dois valores no relógio.

O app do celular tem duas seções na parte de baixo: **Serviços** e **Ajustes**. Em Ajustes ficam o endereço do
servidor, **Enviar ao relógio**, **Desconectar**, o tema e a versão do app.

**Desconectar** no celular apaga a conexão e a última resposta do celular e a conexão do relógio; um relógio fora de
alcance recebe isso ao se reconectar ao celular. Para cortar o acesso de um aparelho perdido, revogue
o token em **Configurações › Dispositivos**.

O QR code contém o endereço do servidor e o token, então trate-o como o token. O leitor é do Google Play Services: o app
não pede permissão de câmera, e o primeiro uso pode levar um instante enquanto o leitor é baixado.

## Tema

Em **Ajustes › Aparência** o app do celular pode seguir o tema do **Sistema** ou ficar **Claro** ou **Escuro**. Os
widgets usam a mesma escolha. Com **Sistema**, um widget pode manter as cores anteriores até a próxima atualização. O app
do relógio é sempre escuro.

## Adicionar widgets, bloco e complicação

- **Widgets:** mantenha o dedo na tela inicial do celular, abra Widgets e escolha Homora. O compacto ocupa
  uma única célula; mantenha o dedo sobre um widget já colocado para redimensioná-lo. Tamanhos menores mostram menos.
- **Bloco:** no relógio, adicione um bloco e escolha Homora.
- **Complicação:** edite o mostrador, escolha um espaço e selecione **Serviços fora do ar**. O mostrador define quais
  espaços e formatos existem.

## Atualidade dos dados

Os apps atualizam a cada 30 segundos enquanto abertos. O celular guarda a última resposta e a mostra, com o horário,
quando não consegue acessar o servidor. Os widgets são atualizados em segundo plano a cada 15 minutos,
aproximadamente, e o Android pode atrasar isso para economizar bateria; por isso cada widget mostra o horário dos dados.
O bloco e a complicação consultam o servidor quando o sistema os redesenha e não mostram números com mais de 20 minutos.
Para alertas imediatos, use as [notificações](notifications-and-status-page.md).

## Problemas

| Mensagem                            | O que verificar                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| O servidor recusou este token       | O token foi revogado ou copiado incompleto. Crie outro.                                         |
| Não foi possível acessar o servidor | Endereço, rede ou VPN e certificado. Abra o endereço no navegador do celular.                   |
| Resposta inesperada                 | O endereço aponta para outro lugar, ou o servidor é mais antigo que o app.                      |
| Falha ao enviar ao relógio          | Relógio pareado e conectado, app instalado nele, ambos da mesma release ou chave de assinatura. |

Para compilar e instalar os apps, siga o
[`clients/README.md`](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md) (em inglês).

# Apps de celular e relógio

O Homora tem dois apps Android pequenos que respondem uma pergunta: meus serviços estão no ar? Eles são **somente
leitura**, e você mesmo compila e instala; não estão em nenhuma loja.

| App                              | Mostra                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------ |
| Celular (Android)                | Lista de serviços com o estado e dois widgets de tela inicial (lista e resumo) |
| Relógio (Wear OS 3 ou mais novo) | Lista de serviços, um bloco (tile) e uma complicação no mostrador              |

## Antes de começar

- Uma versão do Homora que tenha **Configurações › Dispositivos**.
- Um endereço **HTTPS** do servidor que o celular e o relógio alcancem, com um certificado em que o Android já confie.
  HTTP puro e certificados autoassinados são recusados. Veja [implantação](deployment.md); um endereço alcançável não
  torna, por si só, uma instalação segura para exposição.

## Conectar

1. No Homora, abra **Configurações › Dispositivos**, dê um nome ao aparelho e selecione **Criar token**. Copie o token:
   ele é mostrado uma única vez.
2. No app do celular, digite o endereço do servidor, cole o token e selecione **Conectar**.
3. Com o relógio pareado e o app instalado, o celular envia a conexão sozinho. **Enviar ao relógio** envia de novo. Também
   é possível digitar os dois valores no relógio.

**Desconectar** no celular apaga a conexão do celular e do relógio; um relógio fora de alcance recebe isso ao se
reconectar ao celular. Para cortar o acesso de um aparelho perdido, revogue
o token em **Configurações › Dispositivos**.

## Adicionar widgets, bloco e complicação

- **Widgets:** mantenha o dedo na tela inicial do celular, abra Widgets e escolha Homora.
- **Bloco:** no relógio, adicione um bloco e escolha Homora.
- **Complicação:** edite o mostrador, escolha um espaço e selecione **Serviços fora do ar**. O mostrador define quais
  espaços e formatos existem.

## Atualidade dos dados

Os apps atualizam a cada 30 segundos enquanto abertos. Os widgets são atualizados em segundo plano a cada 15 minutos,
aproximadamente, e o Android pode atrasar isso para economizar bateria; por isso cada widget mostra o horário dos dados.
O bloco e a complicação consultam o servidor quando o sistema os redesenha e não mostram números com mais de 20 minutos.
Para alertas imediatos, use as [notificações](notifications-and-status-page.md).

## Problemas

| Mensagem                            | O que verificar                                                                     |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| O servidor recusou este token       | O token foi revogado ou copiado incompleto. Crie outro.                             |
| Não foi possível acessar o servidor | Endereço, rede ou VPN e certificado. Abra o endereço no navegador do celular.       |
| Resposta inesperada                 | O endereço aponta para outro lugar, ou o servidor é mais antigo que o app.          |
| Falha ao enviar ao relógio          | Relógio pareado e conectado, app instalado nele, ambos assinados com a mesma chave. |

Para compilar e instalar os apps, siga o
[`clients/README.md`](https://github.com/JhonatanMedeiros/homora/blob/main/clients/README.md) (em inglês).

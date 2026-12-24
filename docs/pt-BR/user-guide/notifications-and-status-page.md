# Alertas e página de status

## Alertas

Em **Configurações → Canais e padrões**, adicione um canal compatível, como Telegram, ntfy, Discord, Slack ou webhook HTTPS, e envie uma mensagem de teste. Para Telegram, você precisará de um bot, seu token e o identificador numérico da conversa. Proteja esses dados.

![Canais de alerta](../../screenshots/settings-alerts.png)

Endereços privados em webhooks exigem autorização explícita; destinos proibidos continuam bloqueados e certificados TLS são validados. Os segredos dos canais são criptografados. Guarde a chave junto ao backup do banco.

As mensagens mostram o motivo, o código HTTP e o tempo de resposta quando disponíveis. Na recuperação, mostram o tempo entre a primeira falha observada e a recuperação confirmada quando conhecido; quedas iniciadas antes deste recurso podem não ter duração. A URL opcional é a do serviço. Webhooks recebem esses dados em JSON, incluindo `outageDurationMs` quando disponível.

Relatar um incidente manualmente envia o evento `reported`, e a atualização **Resolvido** envia `reported-resolved`, com a sua mensagem; as demais atualizações não enviam nada nem aparecem no sino. Nesses eventos nada foi medido: no webhook, `reason` é `manual`, `status`, `httpStatus` e `latencyMs` são `null`, e `phase` e `message` trazem a atualização. Um receptor que trata `event` deve ignorar valores que não conhece.

Alertas são associados a transições de falha e recuperação; resultados desconhecidos não equivalem a recuperação.
Entregas automáticas com falhas que permitem repetição recebem até cinco tentativas em 24 horas após a primeira; uma
resposta perdida pode causar mensagens duplicadas. A fila e as tentativas são gravadas no banco e recuperadas após
reinício. O sino também mostra eventos no próprio aplicativo, sem exigir canal externo.

### Central de alertas

![A Central de alertas](../../screenshots/alert-center.png)

Abra **Central de alertas** na navegação para revisar o histórico de entregas e suas tentativas, decisões de
encaminhamento, grupos de notificações relacionadas e lembretes ou escalonamentos programados. Use os controles de
página para consultar registros anteriores. O fuso exibido acompanha o navegador. Uma entrega aceita indica aceite
do provedor; isso não comprova que o destinatário final a recebeu. Resultado desconhecido indica que o Homora não
consegue determinar se a tentativa chegou ao provedor. O agrupamento reflete seleção e horário em comum, sem
demonstrar uma causa.

Em **Incidentes**, consulte estados abertos, reconhecidos e resolvidos, incluindo sondas. Reconhecer um incidente
aberto registra quem o reconheceu e interrompe lembretes e escalonamentos futuros; isso não resolve o incidente. Uma
notificação que já está sendo enviada ainda pode chegar. A recuperação automática continua sujeita ao limiar de
monitoramento, e um incidente informado manualmente é resolvido pelo fluxo de atualizações existente.
Incidentes de medição aparecem separadamente para o Homora e origens remotas. Seu reconhecimento também interrompe
etapas futuras sem encerrar o incidente; o monitoramento determina a recuperação. A contagem de verificações afetadas
não estabelece a causa da falha de medição.

O histórico de entregas, etapas, grupos e pares de decisões usa por padrão 90 dias e 10.000 registros por categoria. Defina `HOMORA_ALERT_HISTORY_DAYS`
(1–3650) e `HOMORA_ALERT_HISTORY_ENTRIES` (100–1.000.000) antes de iniciar o Homora para alterar esses limites. A
limpeza ocorre em lotes e preserva trabalhos pendentes e evidências ainda necessárias para recuperação, por isso os
limites são metas e não tetos rígidos. A tela de entregas mostra os limites efetivos e o número de registros removidos.
Para uma entrega com falha, **Reenviar entrega** pede confirmação e cria outra entrega auditada. O canal precisa
continuar habilitado e todos os eventos de um grupo devem estar atuais; uma etapa reconhecida ou resolvida não pode
ser reenviada. Testes podem ser executados novamente nas configurações do canal. Um resultado incerto não oferece
reenvio, pois o provedor pode já ter aceitado a mensagem.

Em **Silêncios**, crie uma supressão temporária com motivo e duração de um minuto a 30 dias. Escolha até 100 valores
em cada categoria para restringir por serviço ou sonda, grupo, tipo de evento ou gravidade. Valores da mesma
categoria são alternativas; todas as categorias selecionadas devem corresponder. Uma categoria vazia corresponde a
todos os valores e, se todas estiverem vazias, o silêncio atinge todos os alertas; revise a confirmação antes de
criar. O silêncio afeta apenas notificações externas: monitoramento, incidentes e caixa de entrada continuam.
Manutenção permanece independente. Cancele um silêncio ativo para permitir novamente as notificações correspondentes;
um incidente ainda aberto pode gerar um aviso de estado atual. O histórico mostra escopo, autor, término e detalhes
do cancelamento.

Em **Regras de encaminhamento**, defina uma prioridade única não negativa, condições opcionais e uma ação explícita.
As regras habilitadas são avaliadas em ordem crescente de prioridade e a primeira correspondência vence. Se nenhuma
corresponder, o alerta vai para todos os canais habilitados, exceto falhas e recuperações de medição, que exigem uma
regra correspondente. Esses eventos informam que o monitoramento não conseguiu medir as verificações com confiabilidade;
eles não estabelecem o motivo. Sem canais elegíveis, a decisão ainda é registrada. A
ação de descarte suprime entregas externas e pede confirmação. Use **Simular encaminhamento** para avaliar as regras
salvas sem enviar uma mensagem; serviço e grupo são uma combinação hipotética, então confira se correspondem.

Ao editar uma regra, **Comparar com as regras salvas** reexecuta até 200 eventos recentes desta instalação (dos
últimos 30 dias) com as regras salvas e com o seu rascunho, e informa quantos avisos iriam para outros canais, passariam
a ser suprimidos ou deixariam de ser, e seriam agrupados de outra forma, com os nomes dos canais que passariam a
receber ou deixariam de receber avisos. Eventos já silenciados são contados à parte: uma mudança de regra não os afeta.
Com menos de 20 eventos a resposta diz que o histórico é insuficiente, pois zero mudanças então não prova nada. A
comparação não envia mensagem, não salva nada e não altera nenhuma regra; nada é aplicado até você apertar
**Salvar**. Ela vale só para os eventos da amostra.

Uma regra de entrega pode agrupar eventos por serviço ou sonda, ou por grupo de serviços, em uma janela de um a 900
segundos. Horários semanais usam um fuso IANA e podem atravessar a meia-noite; `24:00` representa o fim do dia
selecionado. Quando o relógio repete um minuto local, ambas as ocorrências correspondem; um minuto local ignorado não
ocorre. Fora da janela, a entrega é adiada. Silêncios têm precedência e manutenção permanece independente. Adicione
até dez etapas de lembrete ou escalonamento, cada uma com prazo, canais e repetições opcionais limitadas. O
reconhecimento ou a resolução interrompe etapas futuras; uma regra de descarte não as executa. Se outra pessoa mudar a
regra enquanto você a edita ou exclui, o Homora informa o conflito e preserva a versão mais recente para revisão.

Ao editar os horários de notificação, uma régua semanal mostra as janelas de cada dia e se o horário atual, no fuso
escolhido, está dentro delas.

Use **Transferir regras de alerta** para baixar um arquivo JSON separado ou colar um arquivo para importação. O
arquivo contém nomes de monitores, grupos e canais, então compartilhe com cuidado; ele não contém destinos nem segredos dos
canais. Mapeie explicitamente cada monitor, grupo e canal referenciado, confira a prévia e confirme. Regras com
mapeamento ausente ou prioridade ocupada são ignoradas; regras e canais existentes não são sobrescritos. Se a
configuração mudar depois da prévia, gere outra antes de importar. Silêncios ativos, histórico de entregas e
reconhecimentos não são transferidos.

### Slack

1. No Slack, [crie um webhook de entrada](https://api.slack.com/messaging/webhooks): crie ou selecione um aplicativo, habilite webhooks de entrada e adicione um ao workspace. Escolha o canal de destino e autorize.
2. Em **Configurações → Canais e padrões**, escolha **Adicionar Slack** e informe a URL do webhook de entrada. Salve e use **Enviar teste**.

A URL é um segredo; o Homora a criptografa e não a exibe novamente. Destinos do Slack exigem HTTPS e não podem usar redes privadas.

### Verificando assinaturas de webhooks

Opcionalmente, defina ou gere um segredo de assinatura no formulário do webhook. Copie-o para o receptor antes de salvar: o Homora o criptografa e não pode exibi-lo novamente. Na edição, deixe o campo vazio para manter o segredo ou escolha **Limpar segredo salvo** e salve para removê-lo. Canais sem segredo continuam sem assinatura. O envio de teste também é assinado.

Em requisições assinadas, `X-Homora-Timestamp` contém segundos Unix e `X-Homora-Signature` contém `sha256=` seguido do HMAC-SHA256 hexadecimal do timestamp, um ponto e o corpo bruto exato. Verifique antes de interpretar o JSON. Exemplo em Node.js puro:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

function verificarWebhook(corpoBruto, timestamp, assinatura, segredo) {
  if (!/^\d{1,12}$/.test(timestamp ?? '') || !/^sha256=[0-9a-f]{64}$/.test(assinatura ?? ''))
    return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const esperada = createHmac('sha256', segredo)
    .update(`${timestamp}.`)
    .update(corpoBruto)
    .digest();
  const recebida = Buffer.from(assinatura.slice(7), 'hex');
  return timingSafeEqual(esperada, recebida);
}
```

Passe o corpo sem alterações como `Buffer` e os dois cabeçalhos como strings. Mantenha o relógio do receptor sincronizado; a tolerância recomendada de cinco minutos limita a janela de replay. Para rejeitar replays nessa janela, registre as assinaturas aceitas até expirarem e rejeite duplicatas de forma atômica. Tentativas são assinadas novamente com um novo timestamp e ainda podem representar o mesmo evento; torne o processamento idempotente quando necessário.

## Página de status

A página `/status` é opcional e somente leitura. Ela começa desativada. Após habilitá-la nas configurações, escolha explicitamente os serviços que deseja mostrar e revise a prévia. Visitantes recebem informações limitadas de disponibilidade, sem URLs ou credenciais. Importações e propostas de agentes não tornam serviços públicos automaticamente.

Atualizações de incidente marcadas **Mostrar na página de status pública** aparecem sob o incidente com situação, horário e mensagem (até 10 por incidente). Atualizações privadas e quem as escreveu nunca aparecem. Um incidente relatado só aparece quando o serviço é público e tem ao menos uma atualização pública.

A página anônima não torna a aplicação adequada para exposição direta à internet. Veja [instalação e atualizações](deployment.md).

Para limites por cliente atrás de um proxy, configure os endereços de proxies confiáveis e garanta que eles definam `X-Forwarded-For` com segurança (veja [Implantação](deployment.md#rede-privada)).

[Leia os detalhes e limites em inglês](/user-guide/notifications-and-status-page).

## E-mail

Em **Configurações → Canais e padrões**, configure um servidor SMTP e adicione um canal de e-mail com um a
cinco destinatários. Salve o servidor antes de enviar um teste. Os canais compartilham o servidor,
mas cada um tem seu próprio idioma. STARTTLS ou TLS implícito com certificado confiável é obrigatório,
inclusive para servidores na rede local. Autorize a rede privada para um relay local; endereços de
loopback e link-local continuam bloqueados. Relays sem autenticação são aceitos com TLS.

A senha fica criptografada no cofre e não é exibida novamente. Deixe-a em branco para manter a senha
salva ou limpe o usuário e salve para desativar a autenticação. Guarde juntos os backups do banco e
da chave do cofre. Configurações SMTP e destinatários não entram nas exportações portáveis. O teste
envia um e-mail real. A aceitação pelo relay não garante a entrega na caixa de entrada; novas
tentativas podem duplicar mensagens após uma aceitação parcial ou perda de resposta.

### Indicadores de status

Para cada monitor público, as configurações da página oferecem trechos Markdown e HTML para um
indicador com o nome e o estado atual. Ele só está disponível enquanto a página estiver ativada e
o monitor for público. O endereço usa um identificador aleatório; qualquer pessoa com o endereço
pode ver o indicador. As respostas podem ficar em cache por 15 segundos. O gateway também precisa
permitir `/api/public/badge/<slug>.svg` para que visitantes vejam os indicadores.

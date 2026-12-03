# Alertas e página de status

## Alertas

Em **Configurações → Alertas**, adicione um canal compatível, como Telegram, ntfy, Discord, Slack ou webhook HTTPS, e envie uma mensagem de teste. Para Telegram, você precisará de um bot, seu token e o identificador numérico da conversa. Proteja esses dados.

![Canais de alerta](../../screenshots/settings-alerts.png)

Endereços privados em webhooks exigem autorização explícita; destinos proibidos continuam bloqueados e certificados TLS são validados. Os segredos dos canais são criptografados. Guarde a chave junto ao backup do banco.

As mensagens mostram o motivo, o código HTTP e o tempo de resposta quando disponíveis. Na recuperação, mostram o tempo entre a primeira falha observada e a recuperação confirmada quando conhecido; quedas iniciadas antes deste recurso podem não ter duração. A URL opcional é a do serviço. Webhooks recebem esses dados em JSON, incluindo `outageDurationMs` quando disponível.

Relatar um incidente manualmente envia o evento `reported`, e a atualização **Resolvido** envia `reported-resolved`, com a sua mensagem; as demais atualizações não enviam nada nem aparecem no sino. Nesses eventos nada foi medido: no webhook, `reason` é `manual`, `status`, `httpStatus` e `latencyMs` são `null`, e `phase` e `message` trazem a atualização. Um receptor que trata `event` deve ignorar valores que não conhece.

Alertas são associados a transições de falha e recuperação; resultados desconhecidos não equivalem a recuperação. Entregas podem ser repetidas em caso de falha e mensagens na fila em memória podem ser perdidas durante o encerramento. O sino também mostra eventos no próprio aplicativo, sem exigir canal externo.

### Slack

1. No Slack, [crie um webhook de entrada](https://api.slack.com/messaging/webhooks): crie ou selecione um aplicativo, habilite webhooks de entrada e adicione um ao workspace. Escolha o canal de destino e autorize.
2. Em **Configurações → Alertas**, escolha **Adicionar Slack** e informe a URL do webhook de entrada. Salve e use **Enviar teste**.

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

[Leia os detalhes e limites em inglês](/user-guide/notifications-and-status-page).

## E-mail

Em **Configurações → Alertas**, configure um servidor SMTP e adicione um canal de e-mail com um a
cinco destinatários. Salve o servidor antes de enviar um teste. Os canais compartilham o servidor,
mas cada um tem seu próprio idioma. STARTTLS ou TLS implícito com certificado confiável é obrigatório,
inclusive para servidores na rede local. Autorize a rede privada para um relay local; endereços de
loopback e link-local continuam bloqueados. Relays sem autenticação são aceitos com TLS.

A senha fica criptografada no cofre e não é exibida novamente. Deixe-a em branco para manter a senha
salva ou limpe o usuário e salve para desativar a autenticação. Guarde juntos os backups do banco e
da chave do cofre. Configurações SMTP e destinatários não entram nas exportações portáveis. O teste
envia um e-mail real. A aceitação pelo relay não garante a entrega na caixa de entrada; novas
tentativas podem duplicar mensagens após uma aceitação parcial ou perda de resposta.

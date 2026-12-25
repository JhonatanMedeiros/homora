# Descoberta Docker

A descoberta sugere cartões a partir de labels de contêineres em execução. Ela começa desativada e nunca adiciona serviços sem sua revisão e confirmação.

```yaml
services:
  jellyfin:
    labels:
      homora.url: http://192.168.1.10:8096
      homora.name: Jellyfin
      homora.group: Media
      homora.icon: brand:jellyfin
```

`homora.url` identifica o endereço; nome, grupo, descrição e ícone são opcionais. As labels `homepage.href`, `homepage.name`, `homepage.group`, `homepage.description` e `homepage.icon` também são reconhecidas; `homora.*` tem prioridade. Labels não autorizam monitoramento da rede privada automaticamente.

Revise cada sugestão, ajuste nome, grupo e endereço quando necessário e confirme a importação. O endereço é uma sugestão e pode não estar acessível no navegador. Se o inventário ou a configuração mudar durante a revisão, revise novamente.

## Hosts remotos

É possível criar fontes remotas e usar o agente de descoberta opcional em hosts confiáveis. O token é exibido uma vez e deve ser protegido; revogar uma fonte invalida seu token. O acesso ao Docker deve usar a configuração restrita documentada, com HTTPS e validação de certificado para conexões remotas.

O agente é publicado no GHCR como uma imagem multiarquitetura (`linux/amd64` e `linux/arm64`) em `ghcr.io/jhonatanmedeiros/homora-discovery-agent:latest` (ou com uma tag de release fixa, como `:<versão>`):

```bash
docker run -d --name homora-discovery-agent --restart unless-stopped \
  --user "$(id -u):$(id -g)" --group-add "$(stat -c '%g' /var/run/docker.sock)" \
  -e HOMORA_AGENT_ORIGIN=https://homora.example.home \
  -e HOMORA_AGENT_TOKEN_FILE=/run/secrets/homora-token \
  -v /path/to/protected-token:/run/secrets/homora-token:ro \
  -v /var/run/docker.sock:/var/run/docker.sock:ro \
  ghcr.io/jhonatanmedeiros/homora-discovery-agent:latest
```

Todas as variáveis de ambiente e a opção de compilação local estão no [guia em inglês](/user-guide/docker-discovery).

### Verificações a partir da rede do agente

O agente também pode fazer verificações a partir da própria rede, para serviços que o Homora não alcança diretamente, como
um segundo local atrás de outro roteador. As verificações ficam num arquivo JSON no host do agente; o Homora nunca envia
endereços ao agente, e o agente nunca devolve endereços.

```json
{
  "version": 1,
  "checks": [
    {
      "key": "nas-web",
      "name": "NAS web",
      "type": "http",
      "address": "https://nas.filial.lan",
      "interval": 60
    },
    {
      "key": "roteador",
      "name": "Roteador",
      "type": "ping",
      "address": "http://10.0.3.1",
      "interval": 120
    }
  ]
}
```

- `key`: letras minúsculas, números e hífens (até 63 caracteres), única no arquivo. Liga a verificação ao monitor;
  mantenha-a ao renomear.
- `type`, `address`, `interval` (30–3600 segundos, padrão 60), `expectedStatus` e `match` seguem as regras das
  [sondas](services-and-monitoring.md). Até 100 verificações; o arquivo é lido na inicialização e limitado a 256 KiB.
- Endereços privados são permitidos. Faixas nunca verificadas (como link-local e metadados de nuvem) continuam
  bloqueadas.

Monte o arquivo e informe `HOMORA_AGENT_CHECKS_FILE`. Sem socket Docker, use `HOMORA_AGENT_DOCKER=false`. Para serviços
com CA privada, `HOMORA_AGENT_CHECKS_CA_FILE` aponta o certificado público; a validação continua ligada. O agente publica
em `/docker-push/checks` (e, com métricas de capacidade, em `/docker-push/capacity`), que um proxy reverso próprio também precisa encaminhar. O log mostra só chave, tipo e motivo,
nunca o endereço. O comando completo está no [guia em inglês](/user-guide/docker-discovery).

Em **Integrações → Descoberta Docker → Agentes remotos**, **Verificações** lista o que o agente reporta, com o último
resultado. **Adicionar como monitor** transforma uma verificação numa sonda em **Gerenciar → Sondas**, com histórico,
disponibilidade, incidentes e alertas. Nada é monitorado antes disso. Na sonda, só o nome e a página de status pública
são editados no Homora; tipo, endereço e intervalo seguem o arquivo.

- **Resolução:** os resultados chegam a cada ciclo do agente (`HOMORA_AGENT_INTERVAL`), então histórico e alertas andam
  nesse ritmo.
- **Silêncio:** sem verificações por cinco minutos, os monitores do agente aparecem como não medidos (não como fora do
  ar) e o Homora abre um incidente com o nome do agente, enviado uma vez aos canais de notificação, e de novo quando ele
  volta. Reiniciar o Homora ou renovar o token dá ao agente uma nova janela de cinco minutos.
- **Rede do agente com falha** é avaliada à parte: se a maioria dos monitores do agente falha pelo mesmo motivo, eles
  aparecem como não medidos, sem afetar os monitores que o próprio Homora verifica.
- Uma verificação retirada do arquivo continua como monitor, marcada como não reportada. Revogar a fonte mantém os
  monitores e o histórico; remover a fonte os apaga.

## Estado dos containers

O widget de página **Containers Docker** mostra quais containers precisam de atenção. Ele é somente leitura: o Homora nunca inicia, para, reinicia ou atualiza um container, nem lê logs ou inspeciona um deles. É separado da descoberta e vem desligado em cada fonte.

### Como ligar

- **Este host:** configure o acesso ao Docker como na descoberta e ligue **Compartilhar o estado dos containers com widgets e apps de dispositivo** em **Integrações → Descoberta Docker → Este host**.
- **Host remoto:** no menu da fonte, escolha **Ligar estado dos containers** e inicie o agente com `-e HOMORA_AGENT_SHARE_STATE=true`. Nada sai do host sem as duas ações. Atualize antes a imagem do agente: um agente antigo continua publicando apenas a descoberta.

Os containers de uma fonte ligada que precisam de atenção também aparecem, pelo nome, no [app do celular](phone-and-watch.md) de quem tiver um token de dispositivo.

Depois, adicione o widget a uma página e escolha a fonte. Ele guarda a fonte pelo nome; ao renomear ou recriar uma fonte, escolha-a novamente.

Uma fonte ligada inclui **todos** os containers, inclusive os parados. Para deixar um de fora, use a label `homora.state=false`; o agente remoto não envia nem o nome dele.

### O que o widget mostra

- **Precisam de atenção:** containers com healthcheck falhando, reiniciando ou mortos.
- **Parados e pausados:** listados à parte, porque a listagem do Docker não diz se a parada foi intencional.
- Um container em execução sem healthcheck aparece como **Sem healthcheck** ou, em versões do Docker Engine anteriores à 29 que não informam isso, **Healthcheck não informado**. Nenhum dos dois significa saudável.
- Um reinício entre duas leituras pode passar despercebido.

| Condição           | Significado                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------- |
| Indisponível       | A consulta ao Docker local falhou ou a resposta era grande demais. Nada é presumido sobre containers. |
| Desatualizado      | Uma atualização falhou; o widget mantém a última leitura e avisa.                                     |
| Sem dados recentes | O agente remoto não envia há mais de cinco minutos.                                                   |
| Nada ainda         | A opção está ligada, mas o agente não enviou. Confira a versão e `HOMORA_AGENT_SHARE_STATE`.          |

### Dados e limites

De cada container, o Homora guarda ID, primeiro nome, estado e resultado do healthcheck; nunca imagem, comando, labels, portas, endereços, montagens ou redes. Nomes de containers podem revelar informações pessoais: aparecem para o administrador autenticado e não entram em logs, exportações, página pública de status, MCP ou aplicativos de celular e relógio. O estado não cria monitores, incidentes ou notificações.

Só a última leitura de cada fonte é mantida; desligar, revogar ou remover a fonte a apaga, e renovar o token a descarta. A fonte local é lida apenas quando um widget pede, no máximo a cada 30 segundos. Uma leitura tem até 1.000 containers; respostas do Docker são limitadas a 4 MiB e publicações do agente a 512 KiB.

O acesso é o mesmo `GET /containers/json` da descoberta, com `all=true`, então o proxy restrito não precisa de nova permissão. Um proxy reverso próprio na frente do Homora precisa encaminhar também `/docker-push/state` para agentes remotos.

## Segurança e referência

O acesso ao socket Docker é sensível. Consulte os comandos, opções, configuração do proxy e diagnóstico no [guia completo em inglês](/user-guide/docker-discovery) antes de habilitar a descoberta.

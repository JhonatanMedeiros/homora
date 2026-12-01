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

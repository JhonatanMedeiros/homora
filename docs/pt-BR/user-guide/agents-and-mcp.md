# Agentes de IA e MCP

Agentes são opcionais. Uma identidade possui um token e escopos que determinam o que o agente pode consultar ou propor. O agente não recebe credenciais das integrações e não executa alterações na infraestrutura externa.

Com `connections:propose`, o agente pode propor a remoção de uma conexão sem uso. A aprovação humana
remove a conexão e suas credenciais armazenadas; widgets e vínculos de host ou recurso devem ser
removidos antes. A revisão mostra nome, tipo e URL sem credenciais, parâmetros ou fragmento.
Se a proposta ficar desatualizada, crie outra para revisão.

![Página de agentes](../../screenshots/agents.png)

## Configure e revise

1. Em **Agentes**, crie uma identidade com os menores escopos necessários.
2. Guarde o token, mostrado no momento da criação, como uma senha. Configure-o em um cliente MCP confiável.
3. Revise as propostas na interface. Elas só são aplicadas depois da aprovação humana e podem expirar ou ficar desatualizadas.
4. Revogue ou substitua o token quando necessário. A atividade registra decisões e ações relevantes.

### Aplicar sem revisão

Desligado por padrão. Nos detalhes de um agente, **Aplicar sem revisão** faz as propostas das categorias escolhidas serem aplicadas assim que criadas: **Organização** (renomear páginas e grupos, ordenar cards, adicionar tags e favoritos), **Reconhecimentos** (reconhecer um incidente que ninguém reconheceu) e **Layout** (organizar o Resumo e as colunas dos grupos).

Um seletor define as três escolhas usuais, e um interruptor por categoria, logo abaixo, permite qualquer outra combinação (mostrada como escolha personalizada):

| Posição                    | O que é aplicado sozinho                                                |
| -------------------------- | ----------------------------------------------------------------------- |
| **Sempre perguntar**       | Nada.                                                                   |
| **Baixo risco automático** | Organização e layout.                                                   |
| **Confiar nos escopos**    | As três categorias, dentro do que os escopos do agente permitem propor. |

Só valem mudanças que o Homora consegue desfazer exatamente. Exclusões (inclusive remover uma tag ou um favorito), credenciais, conexões, agentes, publicação, incidentes, configuração de widgets e manutenção sempre esperam por você, assim como reversões. Cada agente tem no máximo 20 por hora; depois disso, as propostas esperam normalmente. Toda mudança aplicada assim aparece nas suas notificações com **Desfazer**, que a reverte na hora, a menos que alguém tenha mudado a mesma coisa depois. A mudança da configuração fica registrada na Atividade.

### Histórico e desfazer

O **Histórico** da página Agentes lista as propostas encerradas, da decisão mais recente para a mais antiga, e marca as aplicadas automaticamente ou já revertidas. Uma mudança aprovada nas configurações do próprio Homora tem **Desfazer**. Ao passar o mouse ou focar o botão, o Homora pergunta ao servidor o que aconteceria, sem salvar nada: desfazer limpo, já revertida, bloqueada porque a mesma coisa mudou depois, ou sem inverso exato. A confirmação mostra a mesma resposta e só permite um desfazer limpo. Mudanças que adicionam, editam ou removem um card de serviço não têm desfazer aqui.

### Acesso às ferramentas e uso

Os detalhes de um agente listam todas as áreas de acesso, com os escopos concedidos e os não concedidos. **Uso** conta as propostas dele e as leituras REST entre os 100 eventos de agentes mais recentes. Leituras pelo MCP não são registradas.

## Testar antes, prompts e recursos

- A maioria das tools `propose_*` aceita `dryRun: true`: o Homora valida a mudança e devolve o que você revisaria, sem salvar nada. Propostas que consultam Docker ou Proxmox antes não oferecem essa opção.
- Toda proposta salva inclui `reviewUrl`, a tela onde você aprova ou rejeita.
- `propose_revert` pede para desfazer uma proposta que você aprovou. O Homora calcula o inverso exato; se alguém mudou a mesma coisa depois, ou se a mudança não pode ser revertida exatamente (exclusões, criações, conexões, incidentes), ele avisa e não propõe nada.
- Clientes com suporte a prompts MCP oferecem fluxos prontos: `triage_incident`, `organize_home`, `onboard_homelab` e `weekly_report`. Eles só orientam o agente; cada tool continua conferindo os escopos.
- Com `services:read`, clientes podem anexar `homora://status/overview` e `homora://services/{id}` como contexto.

## Organizar o dashboard com agente externo

O Homora não inclui chat ou modelo para esse fluxo. No cliente MCP escolhido, peça ao agente
externo que consulte os cartões e grupos existentes antes de propor mudanças. Por exemplo, solicite
que mova os cartões de mídia identificados para um grupo existente, crie uma página ou fixe um
favorito nomeado. Se o alvo ou destino for ambíguo, esclareça antes da proposta; não presuma que o
agente possa inferir serviços ausentes do inventário. Revise os alvos e efeitos em **Agentes** e aprove ou rejeite pessoalmente.

Use somente os escopos necessários: `services:read` para o inventário, `proposals:create` para mover
cartões e `organization:propose` para páginas e favoritos. Criar grupos também exige `groups:propose`;
cada item de um lote exige seu respectivo escopo. Nomes, descrições e URLs sanitizadas dos cartões
podem ser visíveis ao cliente MCP e ao provedor do modelo: escolha um cliente confiável e revise suas
configurações de tratamento de dados. O Homora não envia credenciais de integração nem parâmetros de
consulta de URLs nessas leituras. Não inclua credenciais ou detalhes sensíveis no pedido.

Esclarecimento e escolha de alvos dependem do agente externo; o Homora não garante a interpretação
correta de pedidos em linguagem natural. A revisão mostra as mudanças solicitadas; propostas
desatualizadas ou expiradas precisam ser refeitas e revisadas novamente.

![Revisão de uma proposta](../../screenshots/proposal-review.png)

O MCP oferece transporte local por `stdio` e HTTP sem estado. Ambos autenticam o token do agente e não dependem da sessão web. O processo `stdio` acessa diretamente o banco e o cofre; use-o somente com um cliente e usuário de sistema confiáveis. Para acesso por outro dispositivo, siga a configuração HTTPS de rede privada em [instalação e atualizações](deployment.md). Para um cliente com contexto pequeno, use `/mcp?tools=compact` no HTTP ou `HOMORA_MCP_TOOLS=compact` no `stdio` (veja [lista compacta](#lista-compacta-de-ferramentas)); qualquer outro valor de `HOMORA_MCP_TOOLS` impede o processo de iniciar, e outro valor de `tools` recebe `invalid-query`.

Um lote (`propose_batch`) é tudo ou nada: os itens são validados em ordem, então é possível mover grupos para uma página junto com seus widgets. Se um item for inválido, o lote inteiro é rejeitado, nada é alterado e o erro indica o item (`items[n]`), o tipo e o motivo.

Sugestões de configuração de conexão não criam uma conexão automaticamente: o usuário deve abrir o formulário e fornecer credenciais e permissões. Dados recebidos de serviços externos não são instruções confiáveis.

Com `incidents:read`, `get_incident` também retorna as atualizações escritas por pessoas, inclusive as privadas. Com `incidents:propose`, `propose_incident_update` sugere uma nota num incidente existente, aplicada só após sua aprovação. Com `incidents:report`, `propose_incident_report` sugere abrir um incidente manualmente, que notifica seus canais quando aprovado. Notas e relatos são privados, a menos que o agente peça `isPublic: true`, o que exige também `public-status:propose`; a revisão avisa **Torna isto público**. Nada disso é aprovado automaticamente.

Com `services:read`, `list_services` aceita filtros (`query`, `group`, `page`, `tag`, `status`) e `search` encontra serviços, grupos, páginas e tags por texto (monitores avulsos também, com `probes:read`). `get_service_insights` retorna disponibilidade, percentis de latência, motivos de falha, a sequência de falhas atual e os limites de alerta para 24h, 7d ou 30d; `get_monitoring_coverage` lista os monitores cujo estado não é confiável (sem destino, desatualizado, desconhecido, bloqueado ou em manutenção). `get_onboarding_status` e `get_homora_version` retornam o checklist de primeiros passos e a versão em execução; as notas de versão não são buscadas para agentes.

Com `incidents:read`, `get_operational_summary` conta os incidentes abertos e recuperados em 24 horas ou 7 dias, e `list_acknowledgements` mostra quais alertas uma pessoa reconheceu ou silenciou. `list_maintenance` lista as janelas de todos os monitores quando `serviceId` é omitido.

Com `widgets:read`, `get_widget_data` diz o que um widget de página mostra: widgets de integração retornam os dados da conexão (exige também `integrations:read`), widgets de monitoramento indicam as ferramentas com os mesmos dados, e widgets que leem fontes externas (tempo, feeds, IP público) não são consultados para agentes. `list_integration_catalog` (`integrations:read`) lista os tipos de integração e seus campos de configuração.

Três escopos de proposta cobrem o que antes só uma pessoa alterava, sempre com sua aprovação: `monitoring:propose` (`propose_monitor_settings` para limites de alerta e `propose_service_dependency`), `layout:propose` (`propose_widget_config`, que muda só os campos informados; `propose_summary_layout`; e `propose_group_change` com `op: "set-columns"`) e `settings:propose` (`propose_link_type` e `propose_service_defaults`, que decide se novos cards podem monitorar endereços privados; a revisão avisa que isso amplia o que o Homora alcança). Com `discovery:read` e `proposals:create`, `propose_discovered_cards` propõe até 20 cards sugeridos pelo Docker numa única revisão. Tokens existentes não ganham esses escopos automaticamente.

Links extras de um card (`service_links`) aparecem em `get_service`, `list_services`, `list_group_services` e no recurso `homora://services/{id}`; as URLs chegam sem credenciais, query ou fragmento, e o snapshot da revisão de propostas segue a mesma regra. `propose_service_links` (escopo `proposals:create`, ou kind `service-link` no `propose_batch`) propõe `create`, `update`, `delete` ou `set` para até 10 links, com URL HTTP(S) sem credenciais, query ou fragmento, nome opcional, tipo e alvo de abertura; a aprovação humana grava `service-links-update` na auditoria. Links nunca são monitorados e a proposta não altera `allowPrivate`.

`investigate_incident` exige `incidents:read` e `services:read` e retorna evidências históricas limitadas e lacunas, sem erros brutos ou nomes dos serviços. Incidentes simultâneos são uma hipótese de relação, não um diagnóstico.

`list_alert_decisions` exige `incidents:read` e retorna decisões de encaminhamento limitadas, sem mensagens dos eventos, motivos de silêncio, detalhes de canais ou credenciais. Uma decisão de encaminhamento não comprova a entrega.

São retornadas até cinco hipóteses de sobreposição, com as janelas mais recentes primeiro. Incidentes do mesmo monitor com janelas registradas idênticas compartilham uma hipótese e uma contagem; cada sobreposição preservada continua sendo um fato separado. Indicadores de dados ausentes informam quando hipóteses ou fatos de sobreposição foram omitidos. IDs relacionados e contagens não incluem nomes.

Um incidente inexistente retorna um erro da ferramenta com `{ "code": "not-found", "id": <id solicitado> }`; falhas inesperadas continuam genéricas.

[Leia o guia completo de MCP em inglês](/user-guide/agents-and-mcp) e o [inventário de capacidades em inglês](/agent-capabilities).

## Rede

`network:read` permite que um agente pergunte se a sua rede funciona, como ela se comportou e o que uma falha leva junto.
É opcional: tokens existentes não ganham o escopo, nenhum perfil pronto o inclui e um agente não pode concedê-lo por
proposta. As três ferramentas só leem o que o Homora já gravou; nenhuma coleta, sonda ou altera nada.

- `get_network_availability`: se as suas
  [referências de conectividade](services-and-monitoring.md#quando-o-proprio-homora-fica-offline) respondem (externa e
  local) e, para cada fonte de rede, quando foi lida pela última vez, se essa leitura é atual e completa, por que a
  última tentativa falhou e quantos pontos de acesso estão online, offline ou desconhecidos.
- `get_network_trends`: verificações das referências respondidas, com falha e não julgadas, e tráfego gravado das
  interfaces em bytes, em `24h` (padrão), `7d`, `30d` ou `90d`. Um `connectionId` opcional limita o tráfego a uma fonte.
- `get_network_impact`: o que pode estar causando o que falha agora, ou em torno de um `incidentId`, com as evidências
  a favor e contra cada causa. Toda causa é uma inferência, marcada como `probable` (provável) ou apenas `possible`
  (possível); um relatório pode não trazer nenhuma provável, ou nenhuma causa.

As respostas **não levam nomes**: nem endereço IP ou MAC, hostname, cliente, SSID, nome de interface, ponto de acesso,
serviço ou equipamento. Um monitor aparece como `monitorId` e um equipamento como `assetRef`; o agente só descobre o que
são com o escopo que já os lista (`services:read`, `probes:read` ou `inventory:read`). Registros cadastrados como
dispositivos de rede não recebem referência nenhuma. Nada sobre clientes individuais é retornado, nem a contagem.

`null` significa desconhecido e `0` é um zero medido. Uma resposta traz no máximo 20 fontes, 8 séries de tráfego de 45
pontos e, no impacto, 5 causas com 15 monitores afetados cada; `truncated` avisa quando algo ficou de fora. Cada leitura
feita por um token com o escopo aparece em **Atividade** com o nome do agente e a ferramenta, marcada como falha quando o
incidente não existe ou a leitura não pôde ser concluída. Uma chamada recusada não aparece. Veja a
[ADR 0082](../../decisions/0082-network-queries-for-agents.md).

## Inventário físico

`inventory:read` e `inventory:propose` são opcionais: tokens existentes não ganham nenhum dos dois, nenhum perfil pronto
inclui a leitura, e um agente não pode concedê-los por proposta.

`list_inventory` e `get_inventory_item` retornam uma referência opaca, o tipo, o nome, a categoria, o fabricante, o
modelo, o ciclo de vida e quais peças estão instaladas em quê. `availability` só aparece quando o registro tem um monitor
principal e o token também pode lê-lo (`services:read` para um card de serviço, `probes:read` para um monitor avulso).
Locais, posições no rack, endereços IP e MAC, números de série, etiquetas, fornecedores, valores de compra e de energia,
anotações, especificações e identificadores de origem nunca são retornados, e a busca considera apenas nome, fabricante e
modelo, de modo que um filtro também não os revela. Registros arquivados ficam de fora.

`propose_inventory_change` sugere um registro novo, novos campos básicos (somente os ciclos `planned`, `active` ou
`repair`) ou um vínculo com um monitor existente. Nada muda até você aprovar; a revisão mostra cada campo antes e depois.
A aprovação é recusada se o registro mudou nesse meio-tempo, se o agente foi revogado ou perdeu um escopo, ou se a
proposta já foi decidida. Agentes não arquivam, excluem, importam, posicionam equipamentos em racks, gerenciam endereços
nem tocam em infraestrutura real. A auditoria registra quem agiu, a ação, a referência do registro e o resultado, sem
valores dos campos.

## Ferramentas visíveis por escopo

`tools/list` devolve só as ferramentas que os escopos do token permitem, a menos que a [lista compacta](#lista-compacta-de-ferramentas) esteja ativa. Um token só com `services:read` não vê nenhuma
`propose_*`; um token com todos os escopos vê todas, como antes. Uma ferramenta que exige vários escopos aparece só
quando o token tem todos eles; uma que aceita qualquer escopo de proposta (como `list_proposals`) aparece quando o token
tem um deles. A lista é montada a cada pedido, então uma revogação ou rotação deixa de mostrar o que o token não tem mais
já na chamada seguinte. Chamar por nome uma ferramenta que o token não pode usar continua recebendo a mesma recusa, pois
cada ferramenta confere seus escopos novamente. `get_homora_capabilities` informa as mesmas ferramentas, com os escopos
exigidos por cada uma e se ela está disponível. Veja a [ADR 0058](../../decisions/0058-token-scoped-tool-listing.md).

### Lista compacta de ferramentas

Alguns clientes funcionam melhor com uma lista curta. No modo compacto (`/mcp?tools=compact` no HTTP, `HOMORA_MCP_TOOLS=compact`
no `stdio`), `tools/list` devolve só duas ferramentas:

- `find_tools` recebe um `query` opcional. Com `query`, devolve cada ferramenta que o token pode chamar cujo nome, título ou
  descrição contém todas as palavras da busca, com título, tipo (`read` ou `propose`) e esquema de entrada. Sem `query`,
  devolve nome e título de todas as ferramentas que o token pode chamar.
- `call_tool` recebe `name` e `arguments` e executa a ferramenta exatamente como uma chamada direta: a mesma validação,
  simulação e link de revisão, as mesmas linhas de auditoria e as mesmas recusas. Um token sem permissão para a ferramenta
  recebe a mesma recusa de uma chamada direta. Nome desconhecido responde `Tool <nome> not found`.

Os escopos, as regras de aprovação e as ferramentas não mudam; só a lista muda. Recursos e prompts são iguais nos dois modos.
Um cliente que já conhece o nome de uma ferramenta ainda pode chamá-la diretamente.

## Conhecimento e procedimentos

`knowledge:read` é tudo ou nada: o agente lê **todas** as soluções, procedimentos, revisões e anotações de execução,
inclusive antigas, por `search_knowledge`, `get_knowledge_resolution`, `get_runbook` e `list_runbook_runs`. Não há chave
por registro. Sem `incidents:read`, detalhes do incidente como horários, motivo e código HTTP ficam de fora;
`get_similar_incidents` e `get_knowledge_insights` exigem os dois escopos. Autores aparecem apenas como pessoa ou agente.
Nenhum perfil pronto inclui o escopo, e um agente não pode concedê-lo por proposta. Tokens existentes não o ganham.

`knowledge:propose` permite `propose_runbook`; revisar um procedimento existente também exige `knowledge:read`. A revisão
mostra cada texto alterado ao lado do atual, como texto puro, e os monitores vinculados. A aprovação é sempre manual,
mesmo com **Aplicar sem revisão** ligado; uma proposta baseada em um procedimento desatualizado, ou de um agente revogado
ou sem o escopo, não é aplicada. Agentes não escrevem soluções, não seguem listas e não executam nada.

Veja [Conhecimento e procedimentos](knowledge.md).

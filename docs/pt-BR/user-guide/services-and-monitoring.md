# Serviços e monitoramento

## Preparar e revisar manutenção

A visão **Manutenção** (`/maintenance`) lista as janelas abertas e agendadas e inicia uma nova para qualquer serviço.

Ao agendar uma janela pelos detalhes de um serviço, abra **Revisar preparação** para consultar as
janelas atuais e o impacto potencial das dependências manuais. A mesma revisão opcional aparece em
uma proposta de manutenção antes da aprovação ou rejeição. A comparação de sobreposição considera
apenas o monitor selecionado; atualize antes de decidir. O servidor valida novamente a janela atual
ao aplicar a alteração. Relações registradas podem estar incompletas e impacto potencial não é falha
observada. As regras existentes de aprovação, rejeição e autorização continuam válidas.

O checklist é uma orientação para quem revisa: as marcações existem apenas enquanto a tela está
aberta e não são armazenadas, exportadas ou enviadas a agentes. Esta versão não cria nem armazena
procedimentos do usuário e não executa comandos. Notas de manutenção mantêm o armazenamento e as
permissões existentes; conteúdo externo é dado não confiável, não instrução.
Procedimentos escritos pelo usuário exigiriam desenho separado de criação, edição, permissões,
retenção, backup e transferência, além do tratamento de conteúdo não confiável, antes de persistir dados.

Para uma janela encerrada recentemente, **Revisar observações após a manutenção** mostra a última
observação utilizável do próprio monitor somente se ocorreu após a janela, corresponde à configuração
atual e tem no máximo duas vezes o intervalo de verificação. Caso contrário, o resultado é desconhecido.
A observação não comprova recuperação, causa nem o estado dos serviços dependentes. Uma leitura pode
ficar desatualizada e deve ser atualizada; janelas recentes são retidas por até 30 dias.

**Acompanhar dependentes** (abaixo da mesma janela) lista os serviços que você cadastrou como dependentes do monitor,
como hipótese: dependentes não cadastrados não aparecem. Cada linha mostra a última leitura anterior à janela (a linha
de base), a primeira medição depois do fim e um estado: aguardando a primeira verificação, disponível de novo, ainda
com falha ou sem leitura até agora. Uma leitura anterior ao fim da janela nunca confirma recuperação, e leituras de
manutenção ou de destino bloqueado não são medições. O estado é calculado a partir do histórico guardado, então é o
mesmo depois de recarregar a página. Limita-se a 50 serviços e ao histórico retido (até 30 dias).

### Por que este estado?

A página de um serviço tem o painel **Por que este estado?**. Ele separa o endereço que o card abre do endereço que
de fato é verificado, diz quem mede (este Homora ou um agente remoto pelo nome), a idade da última leitura e o
intervalo de verificação, e dá uma causa: em dia, sem endereço, destino bloqueado pela política de rede, em
manutenção, leitura antiga, agente remoto atrasado ou ainda não verificado. Usa a mesma regra da revisão de cobertura
em Atividade, então as duas nunca divergem, e funciona para um serviço local sem integração nem agente. Os endereços
aparecem sem credenciais, parâmetros de consulta ou fragmentos.

Um relatório de agente remoto recebido durante uma janela não é uma amostra válida do serviço, mesmo que ainda esteja recente depois do fim da janela (ou após um reinício): ele não abre nem encerra incidente. Vale o primeiro relatório recebido depois da janela.

## Avaliar impacto potencial das dependências

No mapa, selecione um serviço ou um host convidado e escolha **Avaliar impacto potencial** nos
detalhes. A avaliação do convidado começa pelos cartões explicitamente vinculados a ele. As setas
apontam da dependência para o cartão que a utiliza; cada resultado mostra um caminho mais curto
registrado e indica se é direto ou transitivo. Selecione um cartão visível para revisar suas relações.
Os serviços ficam disponíveis no mapa mesmo quando nenhum está vinculado a um host.

São percorridas apenas dependências manuais entre serviços. Hosts sugeridos não são vínculos
confirmados e não entram no cálculo; a ausência de um caminho registrado não comprova que um serviço
esteja livre de impacto. Impacto potencial não é uma falha observada nem um diagnóstico. Resultados
são limitados a oito etapas e 100 monitores dependentes, com aviso de truncamento; ciclos não causam
repetição infinita. Falhas de leitura são distintas de um grafo vazio, e leituras com mais de dois
minutos devem ser atualizadas. O retrato usa o vocabulário de evidência para relações registradas e
completude desconhecida, sem estabelecer histórico de dependências ou garantir completude.

Agentes com `services:read` já podem consultar as relações manuais por `list_service_dependencies` e
calcular caminhos, sem novas permissões ou acesso a infraestrutura externa. Sugestões de host exigem
o escopo `hosts:read` existente e permanecem separadas das dependências confirmadas.

O resumo e a investigação autenticados resolvem nomes de serviços localmente. Sondas, serviços removidos
e nomes indisponíveis usam o ID do monitor; os bundles de evidências e as respostas MCP não recebem nomes.

Em **Atividade**, o resumo de mudanças agrupa eventos por monitor nas últimas 24 horas ou
em 7 dias. As contagens de início e recuperação contam eventos; o total conta incidentes distintos com
ao menos um evento no período. As contagens usam todo o período retido mesmo quando os detalhes são
limitados. São exibidos até 100 monitores e 100 eventos individuais, com avisos separados de truncamento.
Um resultado vazio não comprova histórico completo nem identifica uma causa.
A duração não é agregada: incidentes podem estar abertos ou se estender além do período selecionado.

## Revisar a cobertura de monitoramento

Em **Atividade**, selecione **Revisar cobertura de monitoramento** para avaliar a configuração atual
e as últimas observações utilizáveis. A avaliação apresenta alvos ausentes, bloqueios pela política
de destino, pausas de manutenção e observações desatualizadas (mais de duas vezes o intervalo de
verificação) ou indisponíveis. Acesse a configuração para revisar o serviço ou a sonda. Uma
observação ausente não significa que o monitor esteja desativado; manutenção não é indisponibilidade.

Cada cartão de serviço já possui um monitor; o intervalo não configurado usa o padrão. A avaliação
não infere a intenção de receber alertas, não verifica canais e não comprova cobertura completa.
Ela não altera configurações nem permissões de rede. Os resultados podem ser ignorados e são
recalculados ao atualizar; não há dispensa persistente. A lista mostra os primeiros 100 resultados.
Atualize avaliações antigas antes de agir. O recurso é determinístico e não exige IA.

Um serviço representa um endereço que você deseja abrir e, opcionalmente, monitorar. O formulário permite configurar nome, URL, categoria, ícone, aparência, verificações, conexões e acesso à rede.

A URL deve ser `http` ou `https`, sem usuário nem senha; `http://` é acrescentado quando você omite. Um endereço já usado por outro cartão é avisado, sem impedir o salvamento. Fechar o formulário com alterações pede confirmação. O que foi digitado nos campos do cartão permanece nesta aba do navegador se a sessão expirar ou a página recarregar, até salvar, descartar ou sair.

![Formulário de serviço](../../screenshots/service-form.png)

## Tipos de verificação

O Homora oferece verificações HTTP(S), ping, TCP, DNS, validade de certificado TLS, palavra-chave, valor em resposta JSON e bancos de dados (PostgreSQL, MySQL/MariaDB e Redis). Configure o tipo, destino, intervalo e opções adequadas ao serviço. O endereço aberto no navegador e o destino de monitoramento podem ser diferentes.

### Verificações de banco de dados

Uma verificação TCP da porta de um banco só mostra que algo escuta ali. As verificações de banco falam o primeiro passo do protocolo, então um processo travado atrás de um proxy, um contêiner parado na inicialização ou outro programa na porta aparecem como indisponíveis. Elas nunca fazem login nem executam consultas, por isso não pedem usuário nem senha.

- **Endereço.** Na aba Monitoramento, o **Endereço do banco de dados** é obrigatório e usa o esquema da verificação: `postgres://db.lan`, `mysql://db.lan:3307` ou `redis://cache.lan` (portas padrão 5432, 3306 e 6379). Usuário, senha, nome do banco, query ou fragmento são recusados, e cada esquema só vale para o seu tipo. Ao escolher o tipo, o formulário sugere o host do cartão com a porta padrão. As sondas aceitam os mesmos endereços.
- **O que conta como resposta.** O PostgreSQL responde se aceita TLS; o MySQL e o MariaDB enviam a saudação; o Redis responde `PONG` ao `PING`.
- **Servidores protegidos.** Um MySQL que recusa o host do Homora ou um Redis que exige senha (`NOAUTH`, `NOPERM`) continuam **disponíveis**, com a marca **login**, porque responderam no próprio protocolo.
- **Qualquer outra resposta** é indisponível como resposta inesperada; sem resposta, conexão fechada ou tempo esgotado (5 segundos) é sem resposta. O Homora nunca guarda nem mostra os bytes recebidos.
- A política de destino é a mesma de uma verificação TCP desse host e porta, inclusive a autorização de rede privada.
- A autorização de rede privada vale para o endereço realmente verificado (o endereço de verificação, quando existe; senão o do cartão): um cartão que abre um endereço privado mas é verificado em um público continua mostrando as falhas dessa verificação, e o painel segue a leitura do servidor.
- O MySQL e o MariaDB contam conexões encerradas antes do login e, depois de `max_connect_errors` seguidas (100 por padrão), podem bloquear o endereço do Homora até um `FLUSH HOSTS`. Uma verificação TCP da porta faz o mesmo. Se aparecer "host is blocked", aumente `max_connect_errors` ou o intervalo da verificação.
- Versões mais antigas do Homora importam esses cartões com a verificação HTTP padrão da URL do cartão.

### Quando o ping não está disponível

Um host que não responde aparece como indisponível (sem resposta). Um Homora que não consegue enviar ICMP é outra coisa: o
serviço continua **Aguardando**, sem abrir incidente nem enviar alerta, e o log do backend repete
`ping check unavailable: ping is missing or not permitted to send ICMP`. O agente remoto informa essa verificação da mesma
forma.

As imagens oficiais dão ao `ping` a capability `cap_net_raw`, para o usuário sem privilégios poder usá-lo. Ele ainda não
consegue quando o contêiner remove `NET_RAW` (`cap_drop`) ou usa `no-new-privileges`, **e** o
`net.ipv4.ping_group_range` do contêiner deixa esse usuário de fora. Libere um dos dois ou use uma verificação TCP. Fora
das imagens oficiais, instale o `ping` e permita que o usuário que executa o Homora o use.

Para testar na imagem oficial, troque o nome e o endereço:

```sh
docker exec <conteiner-do-backend> ping -c 1 -W 2 <host>
```

Um incidente aberto por uma versão anterior por esse motivo é encerrado depois da próxima verificação bem-sucedida.

Endereços privados exigem autorização explícita no serviço; loopback, link-local e outras faixas proibidas continuam bloqueados. Um destino não autorizado aparece como **Sem monitoramento**, sem abrir incidente nem enviar notificação. A validação de TLS permanece ativa. Consulte as regras e limites detalhados no [guia em inglês](/user-guide/services-and-monitoring).

## Estados e incidentes

Os cartões mostram estados como disponível, indisponível, degradado, manutenção ou aguardando. A ausência de uma observação confiável não é tratada como sucesso. Os detalhes mostram o motivo, a latência e as verificações recentes.

### Quando o próprio Homora fica offline

Marque uma sonda como **referência de conectividade** em **Gerenciar → Sondas**, no interruptor **Usar como referência
de conectividade**. O Homora não consulta nenhum endereço por conta própria. Sem referência, as verificações, os
incidentes e os alertas continuam como hoje.

- Uma referência de endereço **público** segura só monitores cujo alvo é público, e só quando toda referência pública
  está indisponível.
- Uma referência **privada**, como o roteador, segura todo monitor que o próprio Homora verifica, e só quando toda
  referência privada está indisponível.
- Uma referência saudável daquele tipo impede a retenção. Uma referência nunca é retida por outra.

Uma falha retida aparece como **Não verificado: o Homora está offline**. É desconhecida, não uma indisponibilidade:
não abre incidente, não envia alerta e não muda o tempo no ar. A própria referência alerta normalmente. O histórico
guarda o motivo. A página pública mostra desconhecido e nunca uma indisponibilidade, sem dizer o motivo.

Quando a maioria das verificações falha do mesmo jeito e não há referência, o início e Sondas apontam para esse
interruptor.

Nunca são retidos: monitores verificados por um agente remoto, heartbeats, incidentes relatados à mão e medições de
uma integração. Um heartbeat também não pode ser referência. Ele é por envio, então a perda de conexão não aparece
como heartbeat perdido até o prazo do próprio heartbeat.

Configure limites de falhas e recuperação para reduzir alertas por oscilações. Os incidentes, o histórico de disponibilidade e as janelas de manutenção ajudam a entender quando houve um problema e por quanto tempo. A manutenção agendada não é uma confirmação de que o serviço funciona.

![Detalhes de disponibilidade de um serviço](../../screenshots/service-detail.png)

### Atualizações e incidentes relatados

Você pode escrever o que está acontecendo em qualquer incidente e relatar um que as checagens não veem, como uma queda
do provedor ou uma mudança que demorou mais que o previsto.

- **Relatar incidente** fica na página de detalhes do serviço e em **Incidentes** de cada sonda, em **Gerenciar →
  Sondas**. Um incidente relatado começa com a primeira atualização, mostra o selo **Relatado** e fica aberto até você
  adicionar uma atualização **Resolvido**. As checagens nunca o abrem nem o fecham, e cada monitor tem no máximo um
  incidente relatado em aberto.
- **Atualizações**, ao lado de um incidente, abre a linha do tempo. Cada atualização tem uma situação (**Investigando**,
  **Identificado**, **Monitorando** ou **Resolvido**), uma mensagem em texto simples de até 1.000 caracteres e a opção
  de aparecer na página de status pública. Um incidente guarda até 100 atualizações.
- Num incidente aberto pelas checagens, toda atualização é uma nota: **Resolvido** não o fecha enquanto as checagens
  ainda falham, e a linha do tempo avisa. Só as checagens o fecham.
- Você pode editar o texto e a visibilidade de uma atualização, e apagá-la, exceto o relato de um incidente relatado e
  a atualização que o resolveu, que só podem ser editados. Atualizações editadas mostram quando mudaram. Cada relato,
  atualização, edição e exclusão fica registrado na atividade (sem a mensagem).
- Um incidente relatado **nunca conta como indisponibilidade**: disponibilidade, meta e barras contam só as checagens
  medidas. Ele entra nos números de incidentes (incidentes por semana, tempo médio de recuperação e maior período sem
  incidente), no banner do painel e na página do serviço.
- Abrir e resolver um incidente relatado notifica os canais de alerta; as outras atualizações não. Incidentes e
  atualizações são histórico: a exportação de configuração não os inclui, o backup do banco de dados sim.
- Os apps de celular e relógio ainda não mostram incidentes relatados.
- Incidentes relatados não têm investigação, porque nada foi medido.

Também é possível registrar onde um serviço roda e suas dependências, para visualizá-las nas telas de host e mapa. As sugestões de host usam o endereço da URL principal e o de cada link extra do cartão; a evidência diz qual endereço casou. Um nome parecido não basta. Um serviço que não roda em nenhum guest (nuvem, VPN) pode ser marcado como **externo** no mapa; ele sai das sugestões e aparece em **Externos**. Vínculos de host, a marca de externo e dependências não vão na exportação e importação. Veja [dashboard](dashboard.md) e [alertas](notifications-and-status-page.md).

[Leia a referência completa de serviços e monitoramento em inglês](/user-guide/services-and-monitoring).

## Gráfico de latência

Nos detalhes do serviço, o gráfico desenha uma faixa por período, da mediana (p50) ao percentil 95 (p95). A parte acima
do limite de "degradado" do serviço aparece destacada, e períodos sem checagens bem-sucedidas ficam vazios. Passe o
ponteiro ou toque em um período para lê-lo; pelo teclado, foque o gráfico e use as setas.

## Investigar um incidente

Escolha **Investigar incidente** nos detalhes do serviço ou em **Atividade**.
A linha do tempo mostra o incidente registrado, até 100 checagens retidas e até 20 incidentes
simultâneos; dados truncados, inválidos ou de cobertura desconhecida são indicados. A coincidência
de horários é uma hipótese, não prova uma causa comum. O histórico de checagens é retido por
30 dias; as dependências históricas e a causa podem ser desconhecidas. Os horários usam o fuso
do navegador. A visão é determinística, não exige modelo, não inicia checagens nem faz alterações
externas.

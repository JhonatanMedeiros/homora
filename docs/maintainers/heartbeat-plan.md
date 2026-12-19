# Plano técnico proposto: heartbeat nativo

**Estado: plano original, com implementação em andamento nesta branch.** O usuário autorizou o
desenvolvimento posterior. Consulte o código e os guias de uso para o comportamento implementado;
as propostas abaixo registram escolhas e pendências de validação, não uma alegação de conclusão.

## Ponto de partida e limites

Homora é um monólito com SQLite e módulo `monitoring`; `monitors` representa cartões e probes,
`service_incidents` referencia monitores e `service_maintenance` usa intervalos `[início, fim)`.
`monitor.ts` executa sondagens, `incidents.ts` mantém sequências de checks, notificações acompanham
transições separadamente, e `monitor-view.ts` alimenta leitores públicos, dispositivos e widgets.
Não transformar uma chegada passiva em sondagem periódica fictícia nem depender de integração,
Proxmox ou agente. A integração Healthchecks existente é externa e não é este recurso.

O heartbeat é um monitor independente e pode ser associado a um cartão de serviço existente; seu
estado permanece separado da verificação do cartão. O monitor independente usa a identidade de
`monitors` e um subtipo próprio em `monitoring/`. Impedir que o motor de sondagem ou o detector de
medição cega processem esse subtipo. Adaptar explicitamente todos os leitores que presumem tipos de
check existentes. Como os rollups atuais contam observações, não produzir disponibilidade percentual
inventada: heartbeat apresenta contagem de oportunidades e estado; percentuais/SLA ficam indisponíveis
até existir uma definição própria revisada. A associação usa uma FK anulada ao excluir o serviço; a
exportação a identifica pelo grupo e URL, e a importação alerta quando não há correspondência única.
Não mudar semântica dos monitores atuais.

## Semântica temporal proposta para revisão

Todos os instantes persistidos são UTC em milissegundos; cálculo de calendário usa fuso IANA e dados
de fuso da instalação. Cada configuração tem uma geração imutável e produz ocorrências ordenadas
`O[i]`. Intervalo usa âncora explícita e duração fixa; horários são uma lista diária local; cron usa
cinco campos de minuto, hora, dia do mês, mês e dia da semana, com semântica de OR quando ambos os
campos de dia forem restritos. Validar limites de frequência, expressão, fuso e próximas ocorrências;
não executar comandos cron. Proposta: mínimo 1 minuto, máximo 366 dias entre ocorrências, tolerância
entre zero e 30 dias, com limites também para número de ocorrências geradas. Para DST, horário local
inexistente é ignorado; horário repetido gera duas ocorrências distintas, por instante UTC. Mostrar
prévia e fuso/offset. Falha ao calcular não deve abrir incidentes silenciosamente; sinalizar erro de
configuração operacional.

Uma ocorrência tem horário previsto `O`, início de aceitação `A` e prazo `D = O + tolerância`.
Proposta: `A` é o ponto médio UTC entre a ocorrência anterior e `O` (na primeira geração, a ativação
é o limite inferior). A janela é `[A, D]`, inclusive no prazo. Para janelas sobrepostas, um evento
válido pertence à ocorrência ainda não satisfeita cujo `O` está mais próximo do instante do evento;
empate escolhe a anterior. Uma ocorrência só aceita uma conclusão satisfatória; um evento não
satisfaz várias ocorrências. Ocorrências não satisfeitas continuam independentes mesmo após outra
ser satisfeita. Em `now > D`, cada uma vencida vira condição ativa; o primeiro prazo abre o único
incidente automático do heartbeat. O agendador só confirma prazo depois de serializar com ingestão
na mesma transação SQLite; no limite exato o evento ainda é pontual. Latência do agendador pode
atrasar confirmação, mas `started_at` é o primeiro prazo, sem retroagir notificações.

O servidor usa a hora de recebimento para janelas e prazos. Um `occurredAt` opcional, em
milissegundos UTC, estabelece ordem causal separadamente por execução ou fluxo avulso; eventos
anteriores ao marco desse fluxo ficam no histórico sem modificar estado. Sem o campo, vale a ordem de
recebimento e não é possível identificar a idade original. Horários mais de cinco minutos no futuro
são rejeitados; eventos com mais de 30 dias ou anteriores à ativação da geração não alteram estado.
Em empate explícito, sucesso/sinal prevalece sobre falha, que prevalece sobre início. Condições mais
recentes não são limpas por sucessos com instante causal anterior. A chave de idempotência identifica
uma tentativa original já aceita: repetição idêntica devolve o resultado sem novo evento, prazo ou
transição; conteúdo diferente retorna conflito. Após expiração da retenção da chave, não se promete
deduplicação. Eventos fora de janela não satisfazem prazo anterior. Sucesso posterior pode recuperar uma condição de prazo vencido apenas quando associado a uma
ocorrência posterior ainda válida; não reescrever a história de prazos expirados. Para evitar acúmulo
irrecuperável, esse sucesso limpa condições de prazo anteriores, mas nunca condições de falha ou de
execução vencida ainda ativas. Sucesso associado a ocorrência anterior a uma condição ativa mais nova
não a limpa. Exemplos a validar com produto:

- `O=10:00`, tolerância 5 min: chegada às 10:05 é pontual; depois é tardia, mesmo se o timer
  ainda não processou o prazo. Às 10:05:00.001 a condição existe logicamente.
- Ocorrências 10:00 e 10:10, tolerância 15 min: 10:11 pode satisfazer 10:10; 10:00 continua
  pendente e vence às 10:15. Uma nova chegada em 10:12 pode satisfazer 10:00 enquanto ela couber
  na janela, sem mudar uma condição mais recente.
- Ocorrência 10:00 vencida, sucesso válido de 10:10: limpa o prazo de 10:00; se execução de
  10:00 ainda estiver falha ou vencida, o incidente continua aberto.

Alterar agendamento cria geração com corte transacional: arquivar pendências da geração antiga sem
inventar recuperação, cancelar prazos futuros e iniciar a nova na confirmação; condições de falha
anteriores permanecem até recuperação explícita. Ativação tem primeira ocorrência futura estrita e
seu primeiro prazo abre incidente mesmo sem nenhuma chegada. Desativar pausa prazos e suprime alertas,
sem apagar histórico ou declarar saúde; reativar inicia nova geração. Deleção requer confirmação na
UI e aplica cascata conforme política atual de monitores.

## Eventos, execuções e estado

Proposta de API de máquina: `POST /api/heartbeats/:id/events`, cabeçalho `Authorization: Bearer TOKEN` e JSON estrito com `type: start | success | failure | signal`, `eventId` obrigatório,
`runId` opcional e `message` opcional. `eventId` e `runId` são identificadores opacos validados,
limitados a 128 bytes; mensagem texto simples com até 500 caracteres, sem controles, sem HTML,
nunca em logs, notificações, MCP ou página pública. Corpo máximo proposto 4 KiB. Nenhum segredo em
URL ou query. Cada evento tem ID de idempotência independente; `runId` agrupa eventos de uma execução.
Rejeitar valores inválidos sem refletir conteúdo. `start` exige `runId`, cria execução aberta e não
satisfaz ocorrência nem recupera. `success`/`failure` com `runId` finalizam exatamente essa execução;
sem `runId`, representam conclusão avulsa. `signal` é sucesso avulso, sem duração. Fim antes de início, segunda falha ou término diferente após sucesso: conflito, sem alterar estado;
retry idêntico é aceito. Uma falha pode receber sucesso posterior com o mesmo `runId` como correção
explícita, sem limpar condições de outras execuções. Falha pontual satisfaz a ocorrência informada,
mas mantém sua condição de falha. Uma execução pode
ser iniciada fora da janela e terminar dentro dela; vinculação à ocorrência é feita na conclusão.

Proposta para execução longa: prazo próprio configurável `maxRuntime`, obrigatório quando se usa
`start`, contado do recebimento; ultrapassá-lo cria condição ativa por `runId`, independentemente do
prazo de ocorrência. Falha explícita cria condição por execução ou evento avulso. Sucesso de uma
execução só limpa sua própria condição; sucesso avulso posterior limpa falhas avulsas anteriores.
Conclusão após timeout da mesma execução limpa apenas sua condição se for sucesso; não apaga prazo de
ocorrência vencido. Execuções simultâneas são isoladas: sucesso de B nunca limpa falha ou timeout de
A. A janela e o timeout são avaliados antes do evento, na mesma transação, para evitar corrida entre
request e timer. Condições ativas determinam estado real; início e evento antigo não restauram saúde.
Definir limites de execuções abertas e ocorrências pendentes e recusar excesso com erro claro, sem
eliminar condições ativas. Ao limpar registros antigos, manter agregados e chaves necessários para
as condições ainda ativas.

## Incidentes, manutenção e notificações

Um único incidente automático aberto por heartbeat agrega todas as condições ativas; atualizar motivo
por vocabulário limitado (`heartbeat-missed`, `heartbeat-failed`, `heartbeat-runtime`) e manter
condições detalhadas separadamente. Abertura, alterações de condição, fechamento, inbox e publicação
de transição devem ser atômicos. Sem falhas ativas, sucesso elegível fecha incidente e notifica
recuperação uma vez; `start` não fecha. Incidentes manuais existentes continuam independentes.

ADR 0044 estabelece que somente o monitor fecha incidentes automáticos: a resolução manual solicitada
é mudança deliberada nessa regra, restrita a heartbeat e sujeita a revisão de ADR. Proposta: ação humana
fecha o registro automático com ator e motivo auditáveis, mas mantém condições ativas e mostra
“resolvido manualmente; condição ainda ativa”. Não emitir recuperação falsa. Enquanto não houver
transição real para saudável, não recriar incidente nem repetir alerta para a mesma condição; novas
condições pertencem ao mesmo episódio suprimido. Ao cessar todas, encerrar episódio sem alerta de
recuperação enganoso; uma falha subsequente abre novo incidente. Auditoria e timeline distinguem fim
manual de recuperação. Testar leitores que hoje pressupõem incidente aberto como fonte do estado.

Manutenção usa união de janelas sobrepostas/contíguas `[início, fim)`; eventos recebidos nela são
retidos como histórico, mas não geram transições, satisfazem oportunidades ou limpam condições. Prazos
que vencem durante a união são suspensos; condições já ativas permanecem, sem novas notificações.
Ao terminar, descartar oportunidades cobertas ou com prazo coberto, não produzir rajada retrospectiva,
e iniciar nova geração com primeira ocorrência estritamente posterior ao fim e tolerância completa.
Condições preexistentes permanecem visíveis e só mudam por eventos elegíveis após o término. Para
edição, exclusão, reinício e manutenção adicionada retroativamente, reconciliar pela hora efetiva do
servidor; nunca apagar incidente ou retirar alerta já emitido. Alertas suprimidos não são reenviados
retroativamente. Mostrar manutenção e estado real separadamente.

Integrar com canais existentes e inbox usando transições do episódio, evitando passar eventos por
`notification_states` como se fossem sondagens; definir entrega e retry consistentes com o mecanismo
existente, sem prometer exatamente uma entrega externa. Não colocar mensagem livre ou token em
notificações. Invalidação de caches e `monitor.changed` devem seguir os limites transacionais atuais.

## Persistência, segurança e contratos

Migração aditiva gerada por Drizzle, sem editar migrações existentes: tabela de configuração
`heartbeats` com FK única para monitor, tipo de agenda, parâmetros validados, fuso, tolerância,
âncora, geração, ativação, `maxRuntime`, hash do token e controle de versão; tabelas para ocorrências,
execuções, condições, eventos e chaves de idempotência com FKs, índices por monitor/prazo e unicidade
por `(heartbeat, eventId)` e `(heartbeat, geração, ocorrência)`. Persistir episódio e fechamento
manual com relação explícita ao incidente, sem criar uma segunda máquina de incidentes incompatível.
Garantir no banco uma única ocorrência/incidente automático aberto por heartbeat, com índice parcial
adequado somente ao subtipo, sem impor restrição inesperada aos dados antigos. Revisar volume e
limites antes de fechar o esquema. Transações serializam ingestão, scheduler, edição e resolução;
reinício reconstrói a partir de dados persistidos e processa prazos vencidos sem duplicar episódios.

Gerar token aleatório de alta entropia por heartbeat; guardar apenas hash criptográfico, comparar em
tempo constante, mostrar uma única vez na criação/rotação por sessão autorizada, `Cache-Control:
no-store`; rotação revoga o anterior atomicamente. Nunca guardar segredo recuperável nem em export,
MCP, logs, mensagens de erro, auditoria, histórico, fixtures reais ou URLs; redigir headers também no
logger Fastify, proxy/nginx e diagnósticos. Não aceitar token no corpo/query. O endpoint máquina
precisa de política de acesso própria declarada em `@homora/contracts` e no `auth-guard`, sem
confundir cookie/CSRF com credencial de máquina; validar o token em toda requisição. Respostas a token
inválido ou ID inexistente devem ser indistinguíveis; limitar taxa por origem e por heartbeat com
limites de memória, sem confiar cegamente em `X-Forwarded-For`. Limitar corpo, IDs, duração e taxa de
eventos; métricas/auditoria sem payload. O recurso não torna segura a exposição de Homora à Internet.

Administração autenticada por sessão: criar/listar/detalhar/editar/desativar/excluir, girar token,
ver histórico paginado e resolver incidente. Contratos explícitos em `packages/contracts` e schemas
compartilhados com DTOs permitidos; endpoints retornam erros estáveis e paginação limitada. Idempotência
retorna mesmo resultado HTTP sem ecoar dados sensíveis; conflito retorna 409, limites 429 e entrada
inválida 400/413. Atualizar registro de contratos, testes e documentação da API. Não aceitar timestamps
fornecidos como autoridade. Retenção proposta: 30 dias para eventos e chaves, limite adicional de
10.000 eventos por heartbeat, poda periódica e no startup em lotes; nunca remover estado ativo ou
incidentes. Explicitar que idempotência dura apenas enquanto chave é retida e que limites de volume
podem reduzi-la; responder sem prometer deduplicação fora desse horizonte. Avaliar proteção contra
crescimento de condições ativas e abuso antes de fixar limites.

## Projeções, interface e portabilidade

- Web: gestão de heartbeats no domínio de monitoramento, criação e edição de intervalo/horários/cron,
  fuso, tolerância e timeout, prévia dos próximos prazos, instruções de chamada com token revelado uma
  vez, cópia acessível e aviso de rotação. Lista/detalhe distinguem aguardando primeiro prazo,
  saudável, falha, atraso, manutenção, desativado e resolução manual com condição ativa. Histórico
  paginado, concorrência por execução, prazo, último sinal e mensagens como texto escapado. Erros,
  carregamento e vazios têm rótulos úteis; teclado, foco, leitores de tela, contraste, 360 px e temas
  claro/escuro. Atualizar mensagens em inglês e pt-BR e documentação de usuário/operador em ambos.
- `monitor-view`, página pública, widgets e dispositivos: usar projeções explícitas e razões
  permitidas; nunca token, mensagem, IDs de execução ou configuração sensível. Respeitar opt-in
  público existente. Adaptar `packages/device-contract`, fixtures versionadas e parsers tolerantes;
  atualizar Android e Wear quando exibirem novos estados, preservando compatibilidade com snapshots
  antigos. Tratar indisponibilidade de uptime de forma explícita, sem falsa porcentagem.
- MCP: leitura apenas de DTO resumido e incidentes com permissões existentes ou escopo novo explícito;
  nunca credenciais, mensagens nem eventos brutos. Qualquer proposta de configuração segue revisão
  humana existente; ingestão e rotação não são ferramentas MCP. Validar também o processo stdio, que
  acessa SQLite diretamente.
- Transferência: acrescentar seção versionada ao registro de transferência e ao formato Homora
  (versão 9 nesta branch), somente configuração portátil, com referências estáveis e validação/preview
  do importador aditivo. Sem tokens, IDs locais, histórico, incidentes ou manutenção. Importar
  desativado e sem credencial; a pessoa gira o token antes de ativar, que cria prazo novo. Exportações antigas continuam
  legíveis; documentar colisões e repetição de importação, sem alterar checks existentes.
- Backup SQLite é diferente de exportação: `scripts/backup.mjs` copia banco e imagem, logo inclui
  hashes, configuração, estado e histórico, mas nunca token em texto. Restore na mesma instalação
  preserva validade dos tokens e reconcilia prazos transcorridos; cópia simultânea pode receber os
  mesmos sinais, exigindo orientação operacional para evitar dupla instância. Testar restauração real
  em arquivos temporários, não tocar backup de usuário.

## Sequência de implementação e aceite

1. Revisar e aprovar semântica, limites, resolução manual e ADR; registrar divergência de ADR 0044.
2. Definir schemas/contratos e migração aditiva com testes de upgrade de banco anterior, preservação
   de dados, integridade e rollback operacional por backup; aplicar skill `homora-migration`.
3. Implementar cálculo puro de agenda e transações de ingestão/scheduler; interligar lifecycle,
   incidentes, manutenção e notificações. Cobrir reinício e concorrência antes de expor endpoints.
4. Implementar contratos autenticados, sigilo, limites e projeções; depois transferência, MCP,
   dispositivos e interface bilíngue. Atualizar ADRs e guias em ambos os idiomas.
5. Testar com relógio controlado: limites inclusivos, tolerância zero, primeira ocorrência, sobreposição,
   atrasos e reordenação, DST e cron, mudanças de fuso/configuração, múltiplas execuções, retries e
   conflito de idempotência, falhas e timeouts simultâneos, resolução manual, manutenção sobreposta,
   reinício e transações concorrentes. Testar retenção sem perda de condições ativas e limites de carga.
6. Testar tokens e dados sensíveis em respostas, logs, auditoria, export, MCP, proxy e backups; políticas
   de acesso e rate limiting; migração com dados reais representativos sintéticos, importações antigas,
   round-trip portátil e restore; snapshots antigos de dispositivos. Nunca usar serviços reais.
7. Executar `bun run check:changed`; para mudança ampla, `bun run check` e `bun run build`; executar
   `bun run test:e2e:build` e `bun run test:e2e` por afetar frontend/contrato API e autenticação máquina.
   Aplicar `homora-ui-check` em navegador nos dois idiomas, temas, tamanhos, teclado e estados; validar
   clientes conforme `clients/README.md`. Registrar versões, resultados e limitações sem alegar que
   passou o que não foi executado. A implementação e a validação permanecem em andamento nesta branch.

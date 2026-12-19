# Heartbeats

Um heartbeat monitora uma tarefa que informa seu resultado ao Homora, como um backup ou script
agendado. Ele funciona sem integração, Proxmox ou agente. Abra **Heartbeats**, adicione um nome e uma
agenda e guarde o token mostrado uma única vez. Se perder o token, troque-o: o anterior deixa de
funcionar imediatamente. O heartbeat começa privado e pode ser incluído na página pública de status.

Escolha um intervalo fixo e sua âncora, uma lista de horários diários ou uma expressão cron de cinco
campos. Horários e cron usam um fuso IANA, como `America/Sao_Paulo`. Os campos cron são minuto,
hora, dia do mês, mês e dia da semana (domingo é 0); listas, faixas e passos são aceitos. Quando os
dois campos de dia são restritos, basta um coincidir. Um intervalo é uma duração fixa, não um dia de
calendário. Confira a prévia dos próximos cinco horários e prazos antes de salvar. Um horário local
inexistente numa mudança de fuso é ignorado; um horário repetido gera duas ocorrências, uma em cada
deslocamento UTC.

A tolerância é somada ao horário agendado para formar o prazo. Um sinal recebido exatamente no prazo
está em dia; depois dele está atrasado. O primeiro prazo pode abrir um incidente mesmo sem qualquer
sinal anterior. Após uma reinicialização, o agendador reconcilia os prazos persistidos, então a
confirmação pode aparecer depois do prazo. Cada ocorrência aceita sinais a partir do ponto médio
entre ela e a anterior; a primeira aceita desde a ativação. Se janelas se sobrepõem, um evento atende
à ocorrência elegível ainda não satisfeita mais próxima da hora de recebimento; em empate, escolhe a
anterior. Um evento nunca satisfaz duas ocorrências. Um evento fora de uma janela elegível não altera
uma ocorrência já expirada.

![Heartbeats de tarefas agendadas](../../screenshots/heartbeats.png)

## Envie um evento

Envie um `POST` JSON para `/api/heartbeats/<id>/events` com `Authorization: Bearer <token>` e
`Content-Type: application/json`. O ID e um exemplo aparecem quando o token é criado. Guarde o token
em um cofre de segredos ou variável de ambiente protegida; não o coloque em URLs, histórico do shell,
mensagens, logs ou exportações. Use HTTPS quando a conexão sair de um host local confiável. Esta
funcionalidade não torna segura a exposição do Homora à Internet.

O corpo contém:

- `type`: `start`, `success`, `failure` ou `signal`. O sinal é um resultado bem-sucedido sem execução.
- `eventId`: identificador único **deste evento**, de 1 a 128 letras, dígitos, `.`, `_`, `:` ou `-`.
  Se a entrega for incerta, tente novamente com o mesmo ID e corpo; reutilizar um ID com conteúdo
  diferente gera conflito. A deduplicação dura enquanto o evento for retido, no máximo 30 dias e
  10.000 eventos por heartbeat; volume alto pode reduzir esse prazo.
- `runId`: identificador no mesmo formato, obrigatório em `start` e opcional no resultado. Use um
  ID diferente para cada execução concorrente e o mesmo ID para seu início e resultado. Resultado de
  uma execução desconhecida gera conflito. Um sucesso posterior para uma execução com falha é uma
  correção explícita; ele não limpa a falha ou o tempo esgotado de outra execução. Uma segunda
  conclusão distinta de uma execução bem-sucedida gera conflito. Sem `runId`, o resultado é avulso;
  `signal` não aceita `runId`.
- `occurredAt` (opcional): instante do evento em milissegundos desde a época Unix. Informe-o quando a
  entrega puder chegar fora de ordem. Eventos mais antigos da mesma execução ou do fluxo avulso são
  registrados como antigos e não mudam o estado. Em horários explícitos iguais, sucesso/sinal prevalece
  sobre falha, que prevalece sobre início. Sem o campo, vale a ordem de recebimento; o Homora não
  consegue identificar a idade original sem ela. Horários mais de cinco minutos no futuro são
  rejeitados; horários com mais de 30 dias não alteram o estado. O prazo usa a hora de recebimento do
  servidor, não a informada pelo cliente.
- `message` (opcional): texto simples de até 500 caracteres, sem caracteres de controle. O
  administrador pode lê-lo no histórico. Não inclua segredos ou dados pessoais.

Configure um tempo máximo de execução para usar `start`. Ele cria um temporizador separado para a
execução; não satisfaz a agenda nem recupera um incidente. Uma falha pontual conta como ocorrência
informada, mas abre uma condição de falha. Um sucesso posterior elegível limpa a condição aplicável e
prazos perdidos anteriores apenas quando não há uma condição mais recente que a sobreponha. Um único
incidente automático reúne as condições ativas e só se recupera quando nenhuma resta. A resolução
manual encerra o registro sem limpar condições ou afirmar recuperação. Uma nova falha após a
recuperação real do episódio pode abrir outro incidente. A lista conta as ocorrências retidas informadas
e perdidas; informadas incluem sucessos e falhas. As janelas abertas contam apenas oportunidades já abertas e não informadas da geração atual; o próximo horário pode ser posterior. Esses números não são percentual de disponibilidade ou SLA.

## Associar um serviço

Ao criar ou editar um heartbeat, é possível associá-lo a um serviço existente. O cartão do serviço
mostra os estados dos heartbeats associados separadamente de sua própria verificação; um não altera
o outro. O cartão mostra até três nomes e a quantidade restante, com um link para a lista completa.
O celular ou relógio mostra o serviço associado quando ele está no retrato recebido pelo dispositivo.
Excluir o serviço remove a associação e mantém o heartbeat e seu histórico.

A exportação portátil identifica o serviço pelo grupo e pela URL, sem usar IDs locais. A importação
associa o heartbeat somente quando encontra ou cria exatamente um serviço correspondente. Se o
serviço estiver ausente ou for ambíguo, a prévia avisa e o heartbeat é importado sem associação.

## Manutenção, histórico e transferência

Durante a manutenção, eventos ficam no histórico, mas não alteram a saúde nem enviam alertas. As
condições anteriores continuam visíveis. Janelas sobrepostas ou contíguas são tratadas como uma;
após o término, a próxima ocorrência e sua tolerância completa formam um novo prazo. Temporizadores
de execuções abertas ficam pausados durante a janela, mesmo que a agenda seja editada durante a
manutenção. Pausar o heartbeat também pausa esses temporizadores; ao reativá-lo, uma nova agenda é
iniciada. Eventos enviados enquanto ele está pausado são recusados. O histórico mostra eventos
antigos ou recebidos em manutenção. O histórico é limitado: eventos e execuções encerradas são removidos após 30 dias, e
os eventos também têm limite de 10.000 por heartbeat. Condições ativas e incidentes não são removidos
por essa limpeza.

A exportação de configuração inclui agendas, mas exclui tokens, mensagens, histórico de execução,
incidentes, manutenção e visibilidade pública. A importação é aditiva: um heartbeat com o mesmo nome é
ignorado; um novo começa pausado, privado e sem token. Troque o token antes de retomá-lo. Um
[backup do banco](import-export-backup.md) é diferente: ele preserva o verificador do token e o
estado, então tokens existentes funcionam após restaurar a mesma instalação. Proteja o backup e evite
executar duas cópias restauradas ao mesmo tempo, pois ambas podem receber os mesmos eventos.

Celular e relógio podem mostrar um resumo limitado e somente leitura. Agentes com `probes:read` podem
usar `list_heartbeats`, que retorna somente estado e horários, nunca tokens, mensagens ou IDs de
execução. As visões pública e de dispositivos não recebem a agenda ou credenciais. Heartbeats não
recebem porcentagem de disponibilidade inventada: ausência de amostras não significa 100% disponível.

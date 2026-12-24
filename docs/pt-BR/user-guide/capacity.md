---
description: 'Escolha métricas de capacidade e entenda atualização, alertas, histórico e previsão de disco.'
---

# Monitoramento de capacidade

O monitoramento de capacidade é opcional. O Homora funciona sem integração de hosts ou agente remoto. Abra **Monitoramento → Capacidade**, escolha **Adicionar métrica** e selecione uma fonte e uma métrica. A coleta começa para essa seleção. A regra de alerta padrão (atenção 80%, crítico 90%) é criada junto; desmarque a opção para coletar sem alertas. O widget **Capacidade** do Resumo mostra uma visão compacta na Home. Adicione-o ao organizar o Resumo se sua página ainda não o tiver. Novas instalações e atualizações adicionam o widget quando os limites da página e da instalação permitem; layouts personalizados do Resumo são preservados, então inclua-o no layout se ele não aparecer. A página Capacidade lista cada métrica com seu uso e estado; abra uma para editar a regra e ver histórico e previsão.

## Fontes e significados

Uma integração de inventário de hosts pode fornecer CPU e memória de nós online e convidados em execução, além do uso do sistema de arquivos raiz dos nós online. No adaptador Proxmox atual, use `node:NOME` ou `guest:qemu:ID` / `guest:lxc:ID` como chave. O uso de disco de convidados não é fornecido; o sistema raiz do nó não é um pool. O adaptador atual limita os valores normalizados aos totais. As leituras e versões suportadas ainda precisam ser validadas em uma instância real; fixtures simuladas não comprovam compatibilidade.

O agente remoto opcional coleta CPU, memória e sistemas de arquivos selecionados sem socket Docker. Crie uma fonte remota e um token conforme [Descoberta Docker](docker-discovery.md#hosts-remotos). Coloque um arquivo JSON no host do agente, monte-o no container e informe seu caminho em `HOMORA_AGENT_CAPACITY_FILE`:

```json
{ "version": 1, "mounts": [{ "key": "data", "path": "/mnt/data" }] }
```

Use `HOMORA_AGENT_DOCKER=false` se não precisar da descoberta Docker. O ciclo padrão é de 60 segundos; com capacidade ativada, o intervalo deve ficar entre 60 e 240 segundos e dividir 3.600 exatamente. Escolha o mesmo intervalo no Homora. Use `host` para CPU ou memória e a chave configurada, como `data`, para disco. Os caminhos ficam no agente e não são enviados ao Homora. O agente precisa ler o ponto selecionado; um container vê os sistemas de arquivos e o namespace disponibilizados a ele, que podem não representar o host. CPU é medida entre duas amostras, portanto o primeiro relatório não tem esse valor. Memória é o total menos a memória livre informada pelo sistema; essa definição difere de sistemas que incluem cache recuperável como disponível. Disco usa blocos disponíveis ao agente; blocos reservados podem contar como usados. Evite somar montagens sobrepostas ou comparar fontes com definições diferentes.

## Dados e alertas

Configure percentuais de atenção e crítico, limites menores para recuperação e durações em minutos, ou parta de um modelo. O formulário marca o limite que contradiz outro e só salva depois da correção. O uso precisa permanecer acima do limite durante a duração configurada; lacunas ou leituras inválidas interrompem a contagem pendente. A histerese exige o limite e a duração de recuperação antes de melhorar o estado. É possível desativar regras. Parar uma métrica ou alterar sua fonte encerra o incidente anterior com essa justificativa, sem afirmar recuperação medida. Incidentes de capacidade são separados da disponibilidade de serviços e não alteram o SLA de disponibilidade.

Uma métrica ausente fica **indisponível**; uma fonte atrasada passa a **dados antigos** e depois indisponível. O último valor válido e seu horário permanecem como contexto. Dados ausentes não viram zero nem recuperam um incidente. Uma falha de atualização pode manter a última visão com um aviso explícito. Eventos de capacidade aparecem na caixa de notificações e nos canais configurados. Entregas são tentadas novamente a partir de uma fila persistente. Um receptor pode usar `capacity.eventId` no webhook para deduplicar: uma queda após o aceite pelo receptor e antes do registro da confirmação pode causar repetição. Opcionalmente, vincule uma métrica a um serviço ou verificação na página da métrica. Durante suas janelas de manutenção, as observações continuam, as transições de capacidade são suprimidas e as notificações pendentes aguardam; incidentes existentes continuam abertos. Transições suprimidas ficam registradas por até 730 dias, com as últimas 100 disponíveis para revisão. Após a manutenção, a contagem de duração sustentada recomeça. Se o monitor vinculado for excluído, os alertas continuam suprimidos até a revisão do vínculo.

## Histórico, retenção e previsão

O histórico mostra agregados horários ou diários e sua cobertura; os agregados também preservam mínimo e máximo. Uma lacuna ou agregado parcial não é zero. A tabela oferece as mesmas leituras sem depender do gráfico. O intervalo configurado controla a coleta. Observações brutas ficam sete dias, agregados horários 90 dias, agregados diários e incidentes encerrados 730 dias. A limpeza é gradual e remove dados brutos somente depois de confirmar o agregado. Há limite de 500 séries ativas; o banco e os backups crescem com as métricas ativadas. Mantenha espaço livre e monitore o banco do próprio servidor.

Uma previsão de disco aparece somente com pelo menos 14 agregados diários suficientemente cobertos, total estável, dados recentes e tendência sustentada de crescimento. Usa tendência robusta e intervalo por reamostragem em blocos, com horizonte de até 180 dias. Redimensionamentos, reinícios bruscos, lacunas e tendências estáveis ou incertas impedem a previsão. O intervalo é uma estimativa, não uma promessa nem um alerta; crescimento e capacidade podem mudar.

## Transferência e dispositivos

A exportação portátil JSON/YAML inclui configurações de métricas e regras sem segredos, mas não observações, incidentes, credenciais, IDs locais de fonte ou vínculos de manutenção. Na importação, as entradas de capacidade aguardam como rascunhos desativados. Associe cada uma a uma fonte compatível em **Monitoramento → Capacidade**; a regra importada permanece desativada até ser revisada e salva. Um backup completo do banco inclui histórico e regras; restaure-o com o procedimento existente e a chave de criptografia. Versões antigas do servidor não abrem um banco com histórico de migrações mais recente.

Um telefone ou relógio pareado pode receber um resumo limitado de capacidade, com atualização, gravidade e última observação. Servidores antigos não o enviam; aplicativos antigos ignoram o campo novo. A resposta do dispositivo não contém endereço da fonte, token nem histórico completo. As ferramentas MCP `list_capacity` e `get_capacity_history` exigem `hosts:read`; `list_capacity_incidents` também exige `incidents:read`. Nomes vindos de fontes externas são dados, não instruções.

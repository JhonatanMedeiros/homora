import type { capacityEn as en } from '../english/index';

export const ptBR: Record<keyof typeof en, string> = {
  'capacitySettings.suppressedEvents': 'Transições suprimidas (últimas 100)',
  'capacitySettings.suppressedEmpty': 'Nenhuma transição suprimida.',
  'capacitySettings.maintenance': 'Agenda de manutenção',
  'capacitySettings.maintenanceNone': 'Sem monitor vinculado',
  'capacitySettings.maintenanceHint':
    'Vincule um serviço ou verificação para suprimir transições de capacidade durante suas janelas de manutenção. Incidentes existentes continuam abertos.',
  'capacitySettings.maintenanceSave': 'Salvar vínculo de manutenção',
  'capacitySettings.maintenanceActive':
    'Manutenção ativa. Transições de capacidade são suprimidas e notificações pendentes aguardam.',
  'capacitySettings.maintenanceMissing':
    'O monitor vinculado não existe mais. Os alertas continuam suspensos até você alterar o vínculo.',
  'capacitySettings.maintenanceMissingOption': 'Monitor indisponível',
  'capacitySettings.maintenanceLoadError': 'Não foi possível carregar os monitores.',
  'capacitySettings.title': 'Capacidade',
  'capacitySettings.hint':
    'Escolha uma fonte e um recurso. A coleta começa somente para métricas selecionadas; regras de alerta são opcionais.',
  'capacitySettings.source': 'Fonte',
  'capacitySettings.chooseSource': 'Escolha uma fonte',
  'capacitySettings.noSources': 'Crie primeiro uma integração de hosts ou fonte de agente remoto.',
  'capacitySettings.name': 'Nome de exibição',
  'capacitySettings.metric': 'Métrica',
  'capacitySettings.resource': 'Chave do recurso',
  'capacitySettings.agentHint':
    'Use host para CPU e memória, ou a chave do ponto de montagem no arquivo de capacidade do agente para disco.',
  'capacitySettings.integrationHint':
    'Use node:NOME para um nó ou guest:qemu:ID / guest:lxc:ID para um convidado. O uso de disco de convidados não está disponível.',
  'capacitySettings.interval': 'Intervalo de coleta em segundos',
  'capacitySettings.intervalHint':
    'Use o mesmo intervalo do agente; escolha de 60 a 240 segundos que dividam uma hora.',
  'capacitySettings.add': 'Adicionar métrica',
  'capacitySettings.saveError':
    'Não foi possível salvar. Verifique a fonte, o recurso e o intervalo.',
  'capacitySettings.rule': 'Regra de alerta',
  'capacitySettings.ruleHint':
    'O alerta abre apenas quando o uso permanece acima do limite. A recuperação usa limites menores e duração sustentada.',
  'capacitySettings.attention': 'Atenção em %',
  'capacitySettings.critical': 'Crítico em %',
  'capacitySettings.attentionRecovery': 'Recuperar atenção em ou abaixo de %',
  'capacitySettings.criticalRecovery': 'Sair do crítico em ou abaixo de %',
  'capacitySettings.enter': 'Duração do alerta em minutos',
  'capacitySettings.recover': 'Duração da recuperação em minutos',
  'capacitySettings.saveRule': 'Salvar regra de alerta',
  'capacitySettings.disableRule': 'Desativar regra de alerta',
  'capacitySettings.criticalInvalid': 'O crítico deve ser maior que a atenção.',
  'capacitySettings.attentionRecoveryInvalid':
    'A recuperação da atenção deve ser menor que a atenção.',
  'capacitySettings.criticalRecoveryInvalid':
    'A saída do crítico deve ser igual ou maior que a atenção e menor que o crítico.',
  'capacitySettings.ruleSaveError': 'Não foi possível salvar a regra de alerta. Tente novamente.',
  'capacitySettings.ruleDisableError':
    'Não foi possível desativar a regra de alerta. Tente novamente.',
  'capacitySettings.pageHint':
    'Uso e regras de alerta da CPU, memória e discos que você escolher coletar.',
  'capacitySettings.noReading': 'Sem leitura atual ou sem regra',
  'capacitySettings.ruleSummary': 'Alerta {attention} / {critical}%',
  'capacitySettings.currentUsage': 'Uso atual: {value}',
  'capacitySettings.ruleOff':
    'Esta métrica não tem regra de alerta ativa. Revise os limites e salve para ativar.',
  'capacitySettings.ruleSaved': 'Regra salva.',
  'capacitySettings.presets': 'Modelos:',
  'capacitySettings.presetDefault': 'Padrão',
  'capacitySettings.presetRelaxed': 'Tolerante',
  'capacitySettings.presetEarly': 'Avisar cedo',
  'capacitySettings.timing': 'Tempo, vale para os dois níveis',
  'capacitySettings.alertAbove': 'Avisar quando passar de',
  'capacitySettings.backToNormal': 'Voltar ao normal em',
  'capacitySettings.leaveCritical': 'Sair do crítico em',
  'capacitySettings.percentUnit': '%',
  'capacitySettings.orLess': '% ou menos',
  'capacitySettings.openAfter': 'Abrir o alerta após',
  'capacitySettings.closeAfter': 'Encerrar após',
  'capacitySettings.minutesAbove': 'min acima do limite',
  'capacitySettings.minutesRecovering': 'min de recuperação',
  'capacitySettings.advanced': 'Avançado: intervalo de coleta',
  'capacitySettings.withDefaultRule': 'Criar já com a regra padrão (atenção 80%, crítico 90%)',
  'capacitySettings.defaultRuleError':
    'A métrica foi adicionada, mas a regra padrão não foi salva. Salve a regra abaixo.',
  'capacitySettings.importError':
    'Não foi possível atualizar a configuração importada. Tente novamente.',
  'capacitySettings.maintenanceSaveError':
    'Não foi possível salvar o vínculo de manutenção. Tente novamente.',
  'capacitySettings.retireError': 'Não foi possível parar a coleta. Tente novamente.',
  'capacitySettings.notFound': 'Esta métrica não é mais coletada.',
  'capacitySettings.moved':
    'O monitoramento de capacidade agora tem página própria em Monitoramento.',
  'capacitySettings.retire': 'Parar coleta',
  'capacitySettings.retireTitle': 'Parar a coleta desta métrica?',
  'capacitySettings.retireHint':
    'A regra para e o histórico permanece até o fim da retenção. Isso não informa uma recuperação.',
  'capacitySettings.cancel': 'Cancelar',
  'capacitySettings.imports': 'Configurações de capacidade importadas',
  'capacitySettings.importHint':
    'Escolha uma fonte compatível para restaurar a métrica. As regras importadas ficam desativadas até serem revisadas e salvas.',
  'capacitySettings.importSource': 'Fonte original: {name}',
  'capacitySettings.bind': 'Associar fonte',
  'capacitySettings.discard': 'Descartar importação',
  'capacitySettings.discardTitle': 'Descartar esta configuração importada?',
  'capacitySettings.discardHint':
    'A configuração pendente será removida. O arquivo original não muda.',
  'capacitySettings.metricList': 'Métricas selecionadas',
  'capacitySettings.details': 'Histórico e previsão',
  'capacitySettings.last7': 'Últimos 7 dias',
  'capacitySettings.last90': 'Últimos 90 dias',
  'capacitySettings.last730': 'Últimos 2 anos',
  'capacitySettings.historyEmpty': 'Ainda não há dados agregados neste período.',
  'capacitySettings.historyError': 'Não foi possível carregar o histórico de capacidade.',
  'capacitySettings.chartLabel':
    'Uso de capacidade ao longo do tempo. Lacunas indicam ausência de dados.',
  'capacitySettings.thresholds': 'Atenção {attention}% · Crítico {critical}%',
  'capacitySettings.table': 'Ver leituras em tabela',
  'capacitySettings.time': 'Horário',
  'capacitySettings.usage': 'Uso',
  'capacitySettings.coverage': 'Cobertura',
  'capacitySettings.partial': 'Há observações ausentes; lacunas não são zero.',
  'capacitySettings.truncated': 'Somente as leituras mais recentes são exibidas.',
  'capacitySettings.forecast': 'Estimativa até encher',
  'capacitySettings.forecastRange':
    'Estimativa {estimate}; intervalo de incerteza de {lower} a {upper}. Baseada em {coverage}% de cobertura diária.',
  'capacitySettings.forecastHint':
    'É uma projeção, não uma garantia. O crescimento e a capacidade podem mudar.',
  'capacitySettings.forecastUnavailable': 'Previsão indisponível: {reason}.',
  'capacitySettings.forecastInsufficient': 'dados contínuos insuficientes',
  'capacitySettings.forecastStale': 'dados antigos',
  'capacitySettings.forecastResized': 'a capacidade mudou',
  'capacitySettings.forecastReset': 'o uso mudou abruptamente',
  'capacitySettings.forecastNoGrowth': 'não há crescimento sustentado',
  'capacitySettings.forecastUncertain': 'a tendência é incerta demais',
  'capacitySettings.forecastHorizon': 'a estimativa ultrapassa o horizonte de 180 dias',
};

import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetAvailability': 'Disponibilidade',
  'pageWidgets.widgetAvailabilityDesc':
    'Percentual de disponibilidade e histórico de verificações de um serviço ou sonda.',
  'availabilityWidget.target': 'Serviço ou sonda',
  'availabilityWidget.targetPlaceholder': 'Selecione um serviço ou sonda monitorado',
  'availabilityWidget.targetHelp':
    'Suporta cartões de serviço e sondas avulsas. Salvo pelo nome para exportações portáteis.',
  'availabilityWidget.targetLoadError': 'Não foi possível carregar serviços e sondas monitorados.',
  'availabilityWidget.targetNotInList':
    'Este alvo não está mais na lista atual (removido ou renomeado).',
  'availabilityWidget.range': 'Período',
  'availabilityWidget.range.24h': '24 horas',
  'availabilityWidget.range.7d': '7 dias',
  'availabilityWidget.range.30d': '30 dias',
  'availabilityWidget.kind.service': 'Serviço',
  'availabilityWidget.kind.probe': 'Sonda',
  'availabilityWidget.kind.heartbeat': 'Heartbeat',
  'availabilityWidget.passive': 'O percentual de disponibilidade não é calculado para heartbeats.',
  'availabilityWidget.unconfigured':
    'Selecione um serviço ou sonda monitorado para ver a disponibilidade.',
  'availabilityWidget.loading': 'Carregando disponibilidade',
  'availabilityWidget.error': 'Não foi possível carregar a disponibilidade.',
  'availabilityWidget.missingTarget': 'O alvo "{name}" não foi encontrado.',
  'availabilityWidget.missingTargetHint':
    'Ele pode ter sido removido ou renomeado. Edite este widget para escolher outro alvo.',
  'availabilityWidget.stale': 'Exibindo dados desatualizados ({time})',
  'availabilityWidget.staleCheck': 'Última verificação {time}',
  'availabilityWidget.now': 'agora mesmo',
  'availabilityWidget.insufficientData': 'Dados insuficientes',
  'availabilityWidget.insufficientDataDetail':
    '{counted} de {min} verificações necessárias para calcular',
  'availabilityWidget.checksSummary': '{up} ok · {down} falhas',
  'availabilityWidget.excludedChecks': '{count} em manutenção/desconhecidas fora da contagem',
  'availabilityWidget.reconfigured':
    'Verificações anteriores à última mudança de configuração são excluídas.',
  'availabilityWidget.openService': 'Abrir detalhes de {name}',
  'availabilityWidget.openHeartbeat': 'Abrir heartbeats para {name}',
  'availabilityWidget.openProbe': 'Abrir sondas para {name}',
  'availabilityWidget.barLabel':
    'Disponibilidade de {name} em {range}: {pct}, {up} ok, {down} falhas',
  'availabilityWidget.state.ok': 'No ar',
  'availabilityWidget.state.down': 'Fora do ar',
  'availabilityWidget.state.degraded': 'Degradado',
  'availabilityWidget.state.maintenance': 'Manutenção',
  'availabilityWidget.state.blocked': 'Bloqueado',
  'availabilityWidget.state.unknown': 'Desconhecido',
  'widgetField.availability.bars': 'Barras do período',
  'widgetField.availability.note': 'Nota explicativa',
};

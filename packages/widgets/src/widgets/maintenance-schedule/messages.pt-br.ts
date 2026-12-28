import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetMaintenanceSchedule': 'Agenda de manutenção',
  'pageWidgets.widgetMaintenanceScheduleDesc': 'Manutenções em andamento e agendadas',
  'maintenance.loading': 'Carregando manutenções',
  'maintenance.error': 'Não foi possível carregar as manutenções.',
  'maintenance.stale':
    'Falha na atualização ou dados desatualizados. Exibindo a última leitura de {time}.',
  'maintenance.empty': 'Nenhuma manutenção agendada',
  'maintenance.ongoing': 'Em andamento',
  'maintenance.scheduled': 'Agendada',
  'maintenance.probe': 'Sonda',
  'maintenance.start': 'Início: {time}',
  'maintenance.end': 'Fim: {time}',
  'maintenance.timezone': 'Horários em {zone}',
  'maintenance.open': 'Abrir detalhes do serviço',
  'maintenance.openHeartbeat': 'Abrir heartbeats',
  'maintenance.openProbe': 'Abrir sondas',
  'maintenance.showing': 'Mostrando {shown} de {total}',
  'maintenance.horizon': 'Período futuro',
  'maintenance.1day': '24 horas',
  'maintenance.7days': '7 dias',
  'maintenance.30days': '30 dias',
  'maintenance.limit': 'Máximo de itens',
  'maintenance.pages': 'Páginas',
  'maintenance.groups': 'Grupos',
  'maintenance.scopeHint':
    'Deixe tudo desmarcado para incluir todos. Atualize aqui seleções renomeadas ou removidas.',
  'maintenance.scopeError': 'Não foi possível carregar páginas e grupos.',
  'widgetField.maintenance.times': 'Início e fim',
  'widgetField.maintenance.timezone': 'Fuso horário',
};

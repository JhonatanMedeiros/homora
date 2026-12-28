import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetLatencyHistory': 'Histórico de latência',
  'pageWidgets.widgetLatencyHistoryDesc': 'Latência atual e histórica de um serviço.',
  'latencyWidget.target': 'Serviço',
  'latencyWidget.select': 'Selecione um serviço',
  'latencyWidget.range': 'Período',
  'latencyWidget.unconfigured': 'Selecione um serviço para ver sua latência.',
  'latencyWidget.loading': 'Carregando latência…',
  'latencyWidget.error': 'Não foi possível carregar a latência.',
  'latencyWidget.missing': 'O serviço não existe mais. Selecione outro serviço.',
  'latencyWidget.current': 'Medição atual',
  'latencyWidget.lastValid': 'Última medição válida',
  'latencyWidget.noData': 'Nenhuma medição de latência válida no histórico disponível.',
  'latencyWidget.noPeriodData': 'Nenhuma medição no gráfico para este período.',
  'latencyWidget.stale': 'A última verificação está desatualizada.',
  'latencyWidget.chartLabel':
    'Mediana da latência por intervalo; lacunas indicam ausência de medições válidas.',
  'latencyWidget.scale': 'Máximo do gráfico:',
  'latencyWidget.values': 'Mostrar valores do gráfico',
  'latencyWidget.gap': 'Sem medição',
  'latencyWidget.chartHelp':
    'Mediana das verificações bem-sucedidas por intervalo. Falhas curtas em um intervalo com medições podem não aparecer como lacunas.',
  'latencyWidget.state.ok': 'Disponível',
  'latencyWidget.state.down': 'Indisponível',
  'latencyWidget.state.degraded': 'Degradado',
  'latencyWidget.state.maintenance': 'Manutenção',
  'latencyWidget.state.blocked': 'Bloqueado',
  'latencyWidget.state.unknown': 'Desconhecido',
  'widgetField.latency.chart': 'Gráfico',
  'widgetField.latency.scale': 'Escala e ajuda',
  'widgetField.latency.values': 'Lista de valores',
};

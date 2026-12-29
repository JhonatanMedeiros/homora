import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetUptimeKumaMonitors': 'Monitores do Uptime Kuma',
  'pageWidgets.widgetUptimeKumaMonitorsDesc':
    'Estados reportados por uma página de status publicada do Uptime Kuma',
  'kumaMonitors.reported': 'Reportado pelo Uptime Kuma · Apenas monitores publicados são visíveis',
  'kumaMonitors.group': 'Filtro por grupo',
  'kumaMonitors.groupHelp': 'Deixe vazio para mostrar todos os grupos; o nome deve ser exato.',
  'kumaMonitors.limit': 'Máximo de linhas',
  'kumaMonitors.empty': 'Nenhum monitor publicado corresponde a este grupo.',
  'kumaMonitors.error':
    'Não foi possível ler a conexão. Confira se a página está publicada e contém no máximo 50 monitores.',
  'kumaMonitors.loading': 'Carregando monitores…',
  'kumaMonitors.preview': 'Os dados dos monitores aparecem após adicionar o widget.',
  'kumaMonitors.stale': 'Exibindo a última leitura bem-sucedida.',
  'kumaMonitors.more': 'Exibindo {shown} de {total} monitores',
  'kumaMonitors.up': 'Ativo',
  'kumaMonitors.down': 'Inativo',
  'kumaMonitors.pending': 'Pendente',
  'kumaMonitors.maintenance': 'Manutenção',
  'kumaMonitors.unknown': 'Desconhecido',
  'widgetField.kuma.group': 'Grupo',
  'widgetField.kuma.source': 'Nota de origem',
};

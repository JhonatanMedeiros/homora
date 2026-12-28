import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetHealthchecksJobs': 'Tarefas do Healthchecks',
  'pageWidgets.widgetHealthchecksJobsDesc': 'Estados das tarefas informados pelo Healthchecks',
  'healthchecksJobs.reported':
    'Informado pelo Healthchecks. Um check bem-sucedido não verifica se um backup pode ser restaurado.',
  'healthchecksJobs.limit': 'Máximo de linhas',
  'healthchecksJobs.loading': 'Carregando checks…',
  'healthchecksJobs.error': 'Não foi possível ler a conexão Healthchecks.',
  'healthchecksJobs.connection': 'Escolha uma conexão Healthchecks.',
  'healthchecksJobs.empty': 'Nenhum check neste projeto.',
  'healthchecksJobs.stale': 'Exibindo a última leitura bem-sucedida.',
  'healthchecksJobs.updated': 'Consultado em {time}',
  'healthchecksJobs.lastPing': 'Último ping: {time}',
  'healthchecksJobs.more': 'Exibindo {shown} de {total} checks',
  'healthchecksJobs.up': 'Ativo',
  'healthchecksJobs.down': 'Inativo',
  'healthchecksJobs.grace': 'Atrasado',
  'healthchecksJobs.new': 'Novo',
  'healthchecksJobs.paused': 'Pausado',
  'healthchecksJobs.unknown': 'Desconhecido',
  'widgetField.healthchecks.lastPing': 'Último ping',
  'widgetField.healthchecks.source': 'Nota de origem',
  'widgetField.healthchecks.updated': 'Horário de atualização',
};

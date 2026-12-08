import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'summary.name': 'Resumo do homelab',
  'summary.desc': 'Estados atuais do monitoramento',
  'summary.online': 'No ar',
  'summary.degraded': 'Degradado',
  'summary.down': 'Fora do ar',
  'summary.unmeasured': 'Sem medição',
  'summary.maintenance': 'Em manutenção',
  'summary.total': '{online} de {total} online',
  'summary.empty': 'Adicione um serviço para começar a monitorar.',
  'summary.emptyScope': 'Nenhum serviço monitorado nesta seleção.',
  'summary.allOnline': 'Todos os serviços monitorados estão no ar.',
  'summary.noneMeasured': 'Nenhum serviço foi medido ainda.',
  'summary.stale': 'Alguns dados podem estar desatualizados.',
  'summary.error': 'Não foi possível ler os dados de monitoramento.',
  'summary.showUnmeasured': 'Mostrar sem medição',
  'summary.groups': 'Grupos',
  'summary.pages': 'Páginas',
  'summary.all': 'Todos quando nenhum estiver selecionado',
};

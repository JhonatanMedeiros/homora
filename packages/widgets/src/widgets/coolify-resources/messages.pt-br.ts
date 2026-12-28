import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetCoolifyResources': 'Recursos do Coolify',
  'pageWidgets.widgetCoolifyResourcesDesc': 'Recursos e estados reportados pelo Coolify',
  'coolifyResources.reported': 'Reportado pelo Coolify',
  'coolifyResources.type': 'Tipo',
  'coolifyResources.state': 'Estado',
  'coolifyResources.limit': 'Máximo de linhas',
  'coolifyResources.all': 'Todos',
  'coolifyResources.application': 'Aplicação',
  'coolifyResources.service': 'Serviço',
  'coolifyResources.running': 'Em execução',
  'coolifyResources.degraded': 'Degradado',
  'coolifyResources.stopped': 'Parado',
  'coolifyResources.unknown': 'Desconhecido',
  'coolifyResources.empty':
    'Nenhum recurso visível para estes filtros. Um token limitado pode retornar uma lista vazia.',
  'coolifyResources.error':
    'Não foi possível ler a conexão. Confira as credenciais e tente novamente mais tarde.',
  'coolifyResources.loading': 'Carregando recursos…',
  'coolifyResources.preview': 'Os recursos aparecem após adicionar o widget.',
  'coolifyResources.more': 'Exibindo {shown} de {total} recursos',
  'coolifyResources.link': 'Abrir endereço {number} de {name}',
  'widgetField.coolify.type': 'Tipo do recurso',
  'widgetField.coolify.links': 'Links',
  'widgetField.coolify.source': 'Nota de origem',
};

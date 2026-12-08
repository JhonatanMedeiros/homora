import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetQuickLinks': 'Links rápidos',
  'pageWidgets.widgetQuickLinksDesc': 'Uma lista compacta de links',
  'pageWidgets.quickLinksTitle': 'Título (opcional)',
  'pageWidgets.quickLinksLabel': 'Nome',
  'pageWidgets.quickLinksUrl': 'URL',
  'pageWidgets.quickLinksAdd': 'Adicionar link',
  'pageWidgets.quickLinksRemove': 'Remover link {number}',
  'pageWidgets.quickLinksUp': 'Mover link {number} para cima',
  'pageWidgets.quickLinksDown': 'Mover link {number} para baixo',
  'pageWidgets.quickLinksEmpty': 'Edite este widget para adicionar links.',
  'pageWidgets.quickLinksInvalid':
    'Informe um nome e uma URL HTTP ou HTTPS sem credenciais para cada link.',
  'pageWidgets.quickLinksLimit': 'Até 12 links',
};

import type { en } from './en';
import { ptBR as layouts } from './layouts.pt-br';
import { ptBR as home } from './home.pt-br';
import { ptBR as summaryGrid } from './summary-grid.pt-br';
import { ptBR as pageWidgets } from './page-widgets.pt-br';
import { ptBR as serviceGroups } from './service-groups.pt-br';
import { ptBR as capacity } from './capacity.pt-br';
import { ptBR as toolbox } from '../toolbox/messages/toolbox.pt-br';
import { ptBR as tv } from './tv.pt-br';

/** The text of the workspace domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...layouts,
  ...home,
  ...summaryGrid,
  ...pageWidgets,
  ...serviceGroups,
  ...capacity,
  ...toolbox,
  ...tv,
};

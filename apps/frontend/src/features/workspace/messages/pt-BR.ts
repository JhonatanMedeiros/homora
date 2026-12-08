import type { en } from './en';
import { ptBR as home } from './home';
import { ptBR as summaryGrid } from './summary-grid';
import { ptBR as pageWidgets } from './page-widgets';
import { ptBR as serviceGroups } from './service-groups';
import { ptBR as capacity } from './capacity';

/** The text of the workspace domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...home,
  ...summaryGrid,
  ...pageWidgets,
  ...serviceGroups,
  ...capacity,
};

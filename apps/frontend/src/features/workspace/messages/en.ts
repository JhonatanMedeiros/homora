import { en as layouts } from './layouts.en';
import { en as home } from './home.en';
import { en as summaryGrid } from './summary-grid.en';
import { en as pageWidgets } from './page-widgets.en';
import { en as serviceGroups } from './service-groups.en';
import { en as capacity } from './capacity.en';
import { en as toolbox } from '../toolbox/messages/toolbox.en';
import { en as tv } from './tv.en';

/** The text of the workspace domain in English, which defines its keys. */
export const en = {
  ...home,
  ...layouts,
  ...summaryGrid,
  ...pageWidgets,
  ...serviceGroups,
  ...capacity,
  ...toolbox,
  ...tv,
} as const;

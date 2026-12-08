import { en as home } from './home';
import { en as summaryGrid } from './summary-grid';
import { en as pageWidgets } from './page-widgets';
import { en as serviceGroups } from './service-groups';
import { en as capacity } from './capacity';

/** The text of the workspace domain in English, which defines its keys. */
export const en = {
  ...home,
  ...summaryGrid,
  ...pageWidgets,
  ...serviceGroups,
  ...capacity,
} as const;

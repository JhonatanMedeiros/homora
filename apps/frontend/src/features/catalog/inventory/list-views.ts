import { CategoriesView } from './categories/index';
import { DiagramsView } from './diagram-editor/index';
import { EnergyView } from './energy/index';
import { InventoryHome } from './home';
import { LocationsView } from './locations/index';
import { NetworkView } from './network/index';
import { RacksView } from './racks/index';
import { SuggestionsView } from './suggestions/index';

/** What each inventory tab shows. */
export const LISTS = {
  items: InventoryHome,
  categories: CategoriesView,
  locations: LocationsView,
  racks: RacksView,
  network: NetworkView,
  energy: EnergyView,
  diagrams: DiagramsView,
  suggestions: SuggestionsView,
};
export type ListName = keyof typeof LISTS;

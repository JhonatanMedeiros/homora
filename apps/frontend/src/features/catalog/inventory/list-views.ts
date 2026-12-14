import { CategoriesView } from './categories';
import { DiagramsView } from './diagrams-view';
import { EnergyView } from './energy-view';
import { InventoryHome } from './home';
import { LocationsView } from './locations-view';
import { NetworkView } from './network-view';
import { RacksView } from './racks-view';
import { SuggestionsView } from './suggestions-view';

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

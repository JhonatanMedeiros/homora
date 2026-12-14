import { CategoriesView } from './categories';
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
  suggestions: SuggestionsView,
};
export type ListName = keyof typeof LISTS;

import { Button } from '@homora/ui/button';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n';
import { CategoriesView } from './categories';
import { InventoryHome } from './home';
import { LocationsView } from './locations-view';
import { newAssetPath } from './paths';
import { RacksView } from './racks-view';
import { InventoryTabs } from './tabs';

const LISTS = {
  items: InventoryHome,
  categories: CategoriesView,
  locations: LocationsView,
  racks: RacksView,
};
export type ListName = keyof typeof LISTS;

/** The views behind the inventory tabs. */
export function ListScreen({ view }: { view: ListName }) {
  const List = LISTS[view];
  return (
    <>
      <PageHeader
        title={t('inventory.title')}
        description={t('inventory.description')}
        actions={
          <Button asChild size="sm">
            <Link to={newAssetPath}>{t('inventory.add')}</Link>
          </Button>
        }
      />
      <InventoryTabs />
      <List />
    </>
  );
}

import { Button } from '@homora/ui/button';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n';
import { LISTS, type ListName } from './list-views';
import { importPath, labelsPath, newAssetPath } from './paths';
import { InventoryTabs } from './tabs';

export type { ListName };

/** The views behind the inventory tabs. */
export function ListScreen({ view }: { view: ListName }) {
  const List = LISTS[view];
  return (
    <>
      <PageHeader
        title={t('inventory.title')}
        description={t('inventory.description')}
        actions={
          <>
            <Button asChild size="sm">
              <Link to={newAssetPath}>{t('inventory.add')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={importPath}>{t('inventory.import.title')}</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={labelsPath}>{t('inventory.labels.title')}</Link>
            </Button>
          </>
        }
      />
      <InventoryTabs />
      <List />
    </>
  );
}

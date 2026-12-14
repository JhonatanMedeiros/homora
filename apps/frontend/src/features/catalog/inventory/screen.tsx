import { Button } from '@homora/ui/button';
import { Link, type NavigateFunction, type Params } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n';
import { AssetScreen } from './asset-screen';
import { CategoriesView } from './categories';
import { EditAssetScreen } from './edit-asset-screen';
import { InventoryHome } from './home';
import { newAssetPath } from './paths';
import { InventoryTabs } from './tabs';

export type InventoryViewName = 'items' | 'categories' | 'new-asset' | 'asset' | 'edit-asset';

type Props = { view: InventoryViewName; params: Params; navigate: NavigateFunction };

/** The screen an inventory address shows. */
export function InventoryScreen({ view, params, navigate }: Props) {
  const uid = params.uid ?? '';
  if (view === 'asset') return <AssetScreen key={uid} uid={uid} navigate={navigate} />;
  if (view === 'edit-asset') return <EditAssetScreen key={uid} uid={uid} navigate={navigate} />;
  if (view === 'new-asset') return <EditAssetScreen key="new" uid={null} navigate={navigate} />;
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
      {view === 'categories' ? <CategoriesView /> : <InventoryHome />}
    </>
  );
}

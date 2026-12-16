import type { NavigateFunction } from 'react-router';
import { inventoryAssetRoutes, inventoryCategories, type Asset } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AssetForm } from '../asset-forms/index';
import { BackLink } from '../back-link';
import { localToday } from '../labels';
import { assetPath, inventoryPath } from '../paths';
import { Loaded } from '../section';
import { useLocationOptions } from '../locations/index';

/** The new-item and edit forms. */
export function EditAssetScreen({
  uid,
  navigate,
}: {
  uid: string | null;
  navigate: NavigateFunction;
}) {
  const asset = useApiQuery(
    inventoryAssetRoutes.get,
    { params: { uid: uid ?? '' }, query: { today: localToday() } },
    { enabled: uid !== null },
  );
  const categories = useApiQuery(inventoryCategories.list);
  const locations = useLocationOptions();
  const done = (path: string) => void navigate(path, { replace: true });
  const form = (current: Asset | null) => (
    <Loaded query={categories}>
      {(data) => (
        <AssetForm
          asset={current}
          categories={data.categories}
          locations={locations}
          onSaved={(saved) => done(assetPath(saved.uid))}
          onCancel={() => done(current ? assetPath(current.uid) : inventoryPath)}
        />
      )}
    </Loaded>
  );
  return (
    <>
      <BackLink to={uid ? assetPath(uid) : inventoryPath} />
      <PageHeader title={uid ? t('inventory.edit') : t('inventory.add')} />
      {uid ? <Loaded query={asset}>{(data) => form(data)}</Loaded> : form(null)}
    </>
  );
}

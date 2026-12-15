import { inventoryAssetRoutes, inventoryCategories, type AssetQuery } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { AssetFilters } from './asset-filters';
import { AssetResults } from './asset-results';
import { localToday } from './labels';
import { Overview } from './overview';
import { Loaded } from './section';
import { useFilters } from './use-filters';
import { useLocationOptions } from './use-locations';

export function InventoryHome() {
  const locations = useLocationOptions();
  const { filters, page, set, setPage, clear } = useFilters();
  const categories = useApiQuery(inventoryCategories.list);
  const list = useApiQuery(inventoryAssetRoutes.list, {
    query: { ...filters, page, today: localToday() } as AssetQuery,
  });
  return (
    <div className="flex flex-col gap-6">
      <Overview />
      <AssetFilters
        filters={filters}
        categories={categories.data?.categories ?? []}
        locations={locations}
        onChange={set}
        onClear={clear}
      />
      <Loaded query={list}>
        {(data) => (
          <AssetResults data={data} filtered={Object.keys(filters).length > 0} onPage={setPage} />
        )}
      </Loaded>
    </div>
  );
}

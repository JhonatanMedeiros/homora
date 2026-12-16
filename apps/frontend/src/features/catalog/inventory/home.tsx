import { inventoryAssetRoutes, inventoryCategories, type AssetQuery } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { AssetFilters } from './asset-forms/index';
import { AssetResults } from './assets/index';
import { localToday } from './labels';
import { Overview } from './overview';
import { Loaded } from './section';
import { useFilters } from './use-filters';
import { useLocationOptions } from './locations/index';

export function InventoryHome() {
  const locations = useLocationOptions();
  const { filters, page, set, setPage, clear } = useFilters();
  const categories = useApiQuery(inventoryCategories.list);
  const list = useApiQuery(inventoryAssetRoutes.list, {
    query: { ...filters, page, today: localToday() } as AssetQuery,
  });
  const filtered = Object.keys(filters).length > 0;
  const emptyUnfiltered = !filtered && list.data !== undefined && list.data.total === 0;
  return (
    <div className="flex flex-col gap-6">
      <Overview />
      {!emptyUnfiltered && (
        <AssetFilters
          filters={filters}
          categories={categories.data?.categories ?? []}
          locations={locations}
          onChange={set}
          onClear={clear}
        />
      )}
      <Loaded query={list}>
        {(data) => <AssetResults data={data} filtered={filtered} onPage={setPage} />}
      </Loaded>
    </div>
  );
}

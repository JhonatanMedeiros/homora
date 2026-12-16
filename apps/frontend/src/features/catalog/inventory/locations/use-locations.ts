import { inventoryLocationRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

export const placeName = (path: readonly string[]) => path.join(' → ');

export function useLocations() {
  return useApiQuery(inventoryLocationRoutes.list);
}

/** Every place as a choice, named by its whole path so two "Shelf" entries stay apart. */
export function useLocationOptions() {
  return (useLocations().data?.locations ?? []).map((item) => ({
    value: item.uid,
    label: placeName(item.path),
  }));
}

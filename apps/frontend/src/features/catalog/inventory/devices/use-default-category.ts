import { inventoryCategories } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

/** A new device is network equipment unless the person says otherwise. */
export function useDefaultCategory() {
  const categories = useApiQuery(inventoryCategories.list).data?.categories ?? [];
  const fallback =
    categories.find((item) => item.key === 'network') ??
    categories.find((item) => item.kind === 'equipment');
  return fallback?.uid ?? '';
}

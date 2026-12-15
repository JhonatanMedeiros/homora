import { inventoryMonitorRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

/** The availability indicator of each record that has one, by record id. */
export function useAvailability() {
  const items = useApiQuery(inventoryMonitorRoutes.availability, {}, { refetchInterval: 30_000 })
    .data?.items;
  return new Map((items ?? []).map((item) => [item.assetUid, item]));
}

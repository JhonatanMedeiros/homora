import { inventoryChoices } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

/** Every current record, for controls that pick one. */
export function useChoices() {
  return useApiQuery(inventoryChoices).data?.assets ?? [];
}

import { networkTopologyRoutes } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useChoices } from '../use-choices';
import { useInventoryAction } from '../use-inventory';

/** The records the internet can enter through, and the write that says which one it is. */
export function useInternetEntry() {
  const equipment = useChoices().filter((item) => item.kind === 'equipment');
  const save = useInventoryAction((fromUid: string) =>
    api.request(networkTopologyRoutes.createLink, {
      body: { fromUid, to: { type: 'internet' }, label: '' },
    }),
  );
  return { equipment, save };
}

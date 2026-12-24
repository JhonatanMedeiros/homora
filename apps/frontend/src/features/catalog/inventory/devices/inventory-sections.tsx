import { inventoryAssetRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { AddressesSection } from '../addresses/index';
import { MonitoringSection } from '../records/index';
import { Loaded } from '../section';

/** Planned addresses and linked services stay where the inventory already records them. */
export function InventorySections({ uid }: { uid: string }) {
  const asset = useApiQuery(inventoryAssetRoutes.get, { params: { uid } });
  return (
    <Loaded query={asset}>
      {(data) => (
        <>
          <AddressesSection asset={data} />
          <MonitoringSection asset={data} />
        </>
      )}
    </Loaded>
  );
}

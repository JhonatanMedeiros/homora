import { inventoryLifecycle, type Asset } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { ConnectionSections } from '../connection-sections';
import { MaintenanceSection } from '../records/index';
import { HostSection, PartsSection } from '../records/index';
import { PlacementSection } from '../locations/index';
import { Loaded } from '../section';
import { TimelineSection } from '../records/index';

/** Everything connected to a record, below its own fields. */
export function AssetRelations({ asset }: { asset: Asset }) {
  const history = useApiQuery(inventoryLifecycle.history, { params: { uid: asset.uid } });
  return (
    <Loaded query={history}>
      {(data) => (
        <>
          {asset.kind === 'component' ? (
            <HostSection asset={asset} />
          ) : (
            <PlacementSection asset={asset} />
          )}
          <PartsSection asset={asset} installations={data.installations} />
          <ConnectionSections asset={asset} />
          <MaintenanceSection asset={asset} history={data} />
          <TimelineSection asset={asset} history={data} />
        </>
      )}
    </Loaded>
  );
}

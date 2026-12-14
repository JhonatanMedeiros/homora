import { inventoryLifecycle, type Asset } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { AddressesSection } from './addresses-section';
import { MaintenanceSection } from './maintenance-section';
import { MonitoringSection } from './monitoring-section';
import { SourcesSection } from './sources-section';
import { HostSection, PartsSection } from './parts-section';
import { PlacementSection } from './placement-section';
import { Loaded } from './section';
import { TimelineSection } from './timeline-section';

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
          {asset.kind === 'equipment' ? <AddressesSection asset={asset} /> : null}
          <MonitoringSection asset={asset} />
          <SourcesSection asset={asset} />
          <MaintenanceSection asset={asset} history={data} />
          <TimelineSection asset={asset} history={data} />
        </>
      )}
    </Loaded>
  );
}

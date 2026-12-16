import type { Asset } from '@homora/contracts';
import { AddressesSection } from './addresses/index';
import { EnergySection } from './energy/index';
import { MonitoringSection } from './records/index';
import { SourcesSection } from './records/index';

/** What a record is connected to beyond its place: network, power, monitors and sources. */
export function ConnectionSections({ asset }: { asset: Asset }) {
  return (
    <>
      {asset.kind === 'equipment' ? <AddressesSection asset={asset} /> : null}
      <EnergySection asset={asset} />
      <MonitoringSection asset={asset} />
      <SourcesSection asset={asset} />
    </>
  );
}

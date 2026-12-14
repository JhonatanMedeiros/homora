import type { Asset } from '@homora/contracts';
import { AddressesSection } from './addresses-section';
import { EnergySection } from './energy-section';
import { MonitoringSection } from './monitoring-section';
import { SourcesSection } from './sources-section';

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

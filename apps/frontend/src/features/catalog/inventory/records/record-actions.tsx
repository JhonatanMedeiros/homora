import type { Asset } from '@homora/contracts';
import { DeleteAction } from '../lifecycle/index';
import { RestoreAction } from '../lifecycle/index';
import { RetireAction } from '../lifecycle/index';

/** Ending and resuming the use of a record, and removing it for good. */
export function RecordActions({ asset, onDeleted }: { asset: Asset; onDeleted: () => void }) {
  const ended = asset.archived || asset.lifecycle === 'retired';
  return (
    <>
      {ended ? <RestoreAction asset={asset} /> : null}
      {ended ? null : <RetireAction asset={asset} mode="retire" />}
      {asset.archived ? null : <RetireAction asset={asset} mode="archive" />}
      <DeleteAction asset={asset} onDeleted={onDeleted} />
    </>
  );
}

import { inventoryLifecycle, type Asset, type RetirementPreview } from '@homora/contracts';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { localToday } from '../labels';
import { RecordFields } from '../record-fields';
import { Loaded } from '../section';
import { useInventoryAction } from '../use-inventory';

function Effects({ preview, archiving }: { preview: RetirementPreview; archiving: boolean }) {
  const lines = [
    preview.installedIn && t('inventory.retire.leavesHost', { name: preview.installedIn.name }),
    preview.rack && t('inventory.retire.leavesRack', { name: preview.rack.name }),
    preview.addresses.length > 0 &&
      t('inventory.retire.releases', { addresses: preview.addresses.join(', ') }),
    preview.parts.length > 0 &&
      t('inventory.retire.keepsParts', { parts: preview.parts.join(', ') }),
    // Retiring keeps the record in the topology, with its links.
    archiving &&
      preview.topologyLinks > 0 &&
      t('inventory.retire.endsLinks', { count: preview.topologyLinks }),
    // A retired device stays listed, so its readings stay with it.
    archiving &&
      preview.sourceReadings > 0 &&
      t('inventory.retire.unlinksReadings', { count: preview.sourceReadings }),
  ].filter((line): line is string => Boolean(line));
  return (
    <ul className="list-disc pl-5 text-sm">
      {(lines.length > 0 ? lines : [t('inventory.retire.nothingHeld')]).map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** Archive hides the record; retire keeps it listed as no longer in use. Both free what it holds. */
export function RetireAction({ asset, mode }: { asset: Asset; mode: 'archive' | 'retire' }) {
  const [on, setOn] = useState(localToday);
  const preview = useApiQuery(
    inventoryLifecycle.retirementPreview,
    { params: { uid: asset.uid } },
    { enabled: false },
  );
  const retire = useInventoryAction(
    () =>
      api.request(inventoryLifecycle.retire, {
        params: { uid: asset.uid },
        body: { version: asset.version, mode, on },
      }),
    { success: t('inventory.saved') },
  );
  const label = t(mode === 'archive' ? 'inventory.retire.archive' : 'inventory.retire.retire');
  return (
    <ConfirmDialog
      trigger={label}
      title={label}
      description={t(
        mode === 'archive' ? 'inventory.retire.archiveHint' : 'inventory.retire.retireHint',
      )}
      confirm={label}
      disabled={!preview.data || !on}
      action={{
        ...retire,
        mutate: (done) => retire.mutate(null, { onSuccess: done }),
        reset: () => {
          retire.reset();
          void preview.refetch();
        },
      }}
    >
      <Loaded query={preview}>
        {(data) => <Effects preview={data} archiving={mode === 'archive'} />}
      </Loaded>
      <RecordFields
        fields={[{ name: 'on', label: t('inventory.retire.on'), type: 'date', required: true }]}
        values={{ on }}
        onChange={(_, value) => setOn(value)}
      />
    </ConfirmDialog>
  );
}

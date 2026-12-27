import { inventoryLifecycle, type Asset, type DeletionImpact } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { queryClient, useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { Loaded } from '../section';
import { useInventoryAction } from '../use-inventory';

function Impact({ impact }: { impact: DeletionImpact }) {
  const lines = [
    impact.parts.length > 0 && t('inventory.deletion.parts', { parts: impact.parts.join(', ') }),
    t('inventory.deletion.history', { count: impact.history }),
    t('inventory.deletion.maintenance', { count: impact.maintenance }),
    t('inventory.deletion.links', { count: impact.monitorLinks + impact.sources }),
    t('inventory.deletion.energy', { count: impact.energy }),
    impact.rack && t('inventory.retire.leavesRack', { name: impact.rack }),
    impact.addresses.length > 0 &&
      t('inventory.retire.releases', { addresses: impact.addresses.join(', ') }),
    impact.diagrams.length > 0 &&
      t('inventory.deletion.diagrams', { names: impact.diagrams.join(', ') }),
    impact.floor !== null && t('inventory.deletion.floor', { name: impact.floor }),
    impact.topologyLinks > 0 && t('inventory.deletion.topology', { count: impact.topologyLinks }),
    t('inventory.deletion.labels'),
  ].filter((line): line is string => Boolean(line));
  return (
    <ul className="list-disc pl-5 text-sm">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

export function DeleteAction({ asset, onDeleted }: { asset: Asset; onDeleted: () => void }) {
  const impact = useApiQuery(
    inventoryLifecycle.deletionImpact,
    { params: { uid: asset.uid } },
    { enabled: false },
  );
  const remove = useInventoryAction(
    () =>
      api.request(inventoryLifecycle.remove, {
        params: { uid: asset.uid },
        body: { fingerprint: impact.data!.fingerprint },
      }),
    {
      success: t('inventory.deletion.done'),
      onSuccess: () => {
        // The record no longer exists, so its cached answers must not be shown again.
        queryClient.removeQueries({
          predicate: (query) => JSON.stringify(query.queryKey).includes(asset.uid),
        });
        onDeleted();
      },
    },
  );
  return (
    <ConfirmDialog
      trigger={t('inventory.deletion.action')}
      title={t('inventory.deletion.action')}
      description={t('inventory.deletion.hint')}
      confirm={t('inventory.deletion.confirm')}
      destructive
      disabled={!impact.data || impact.data.parts.length > 0}
      action={{
        ...remove,
        mutate: (done) => remove.mutate(null, { onSuccess: done }),
        reset: () => {
          remove.reset();
          void impact.refetch();
        },
      }}
    >
      <Loaded query={impact}>{(data) => <Impact impact={data} />}</Loaded>
    </ConfirmDialog>
  );
}

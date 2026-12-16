import { inventoryAddressRoutes, type InventoryAddress } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { useInventoryAction } from '../use-inventory';

export function ReleaseAddress({ entry }: { entry: InventoryAddress }) {
  const release = useInventoryAction(
    () =>
      api.request(inventoryAddressRoutes.release, {
        params: { uid: entry.uid },
        body: { version: entry.version },
      }),
    { success: t('inventory.saved') },
  );
  const label = t('inventory.ipam.releaseNamed', { address: entry.address });
  return (
    <ConfirmDialog
      trigger={t('inventory.ipam.release')}
      triggerLabel={label}
      title={label}
      description={t('inventory.ipam.releaseHint')}
      confirm={t('inventory.ipam.release')}
      action={{ ...release, mutate: (done) => release.mutate(null, { onSuccess: done }) }}
    />
  );
}

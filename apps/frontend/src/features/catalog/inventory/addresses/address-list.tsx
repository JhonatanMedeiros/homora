import { Badge } from '@homora/ui/badge';
import { Link } from 'react-router';
import { inventoryAddressRoutes, type InventoryAddress } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { AddressDialog } from './address-dialog';
import { ConfirmDialog } from '../confirm-dialog';
import { assetPath, subnetPath } from '../paths';
import { useInventoryAction } from '../use-inventory';
import { TOUCH_LINK } from '../link-class';

function Release({ entry }: { entry: InventoryAddress }) {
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

export function AddressList({ entries }: { entries: readonly InventoryAddress[] }) {
  return (
    <ul className="flex flex-col divide-y">
      {entries.map((entry) => (
        <li key={entry.uid} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-mono break-all">{entry.address}</span>
              <Badge variant="outline">
                {t(
                  entry.status === 'assigned'
                    ? 'inventory.ipam.assigned'
                    : 'inventory.ipam.reserved',
                )}
              </Badge>
            </span>
            <span className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
              <Link
                className={`underline underline-offset-4 ${TOUCH_LINK}`}
                to={subnetPath(entry.subnet.uid)}
              >
                {entry.network.name} · {entry.subnet.name}
              </Link>
              {entry.asset ? (
                <Link
                  className={`underline underline-offset-4 ${TOUCH_LINK}`}
                  to={assetPath(entry.asset.uid)}
                >
                  {entry.asset.name}
                </Link>
              ) : null}
              {entry.label ? <span>{entry.label}</span> : null}
            </span>
          </div>
          {entry.releasedAt === null ? (
            <div className="flex gap-2">
              <AddressDialog entry={entry} />
              <Release entry={entry} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

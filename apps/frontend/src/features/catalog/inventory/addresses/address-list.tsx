import { Badge } from '@homora/ui/badge';
import { Link } from 'react-router';
import type { InventoryAddress } from '@homora/contracts';
import { CopyButton } from '@/components/copy-button';
import { t } from '@/i18n/index';
import { AddressDialog } from './address-dialog';
import { ReleaseAddress } from './release-address';
import { assetPath, subnetPath } from '../paths';
import { TOUCH_LINK } from '../link-class';

export function AddressList({ entries }: { entries: readonly InventoryAddress[] }) {
  return (
    <ul className="flex flex-col divide-y">
      {entries.map((entry) => (
        <li key={entry.uid} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
          <div className="min-w-0">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-sm font-medium break-all tabular-nums">
                {entry.address}
              </span>
              <CopyButton
                iconOnly
                text={entry.address}
                label={t('inventory.copyValue', { label: entry.address })}
                doneLabel={t('inventory.copied')}
                className="size-6 p-0"
              />
              <Badge variant={entry.status === 'assigned' ? 'secondary' : 'outline'}>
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
              <ReleaseAddress entry={entry} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

import { Badge } from '@homora/ui/badge';
import type { AssetAvailability } from '@homora/contracts';
import { formatAgo, t } from '@/i18n';

/** What a monitor last saw, and how old that is. It describes the monitor, not the hardware. */
export function StatusLine({
  status,
  stale,
  checkedAt,
}: Pick<AssetAvailability, 'status' | 'stale' | 'checkedAt'>) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <Badge
        variant={
          status === 'unavailable'
            ? 'destructive'
            : status === 'available'
              ? 'secondary'
              : 'outline'
        }
      >
        {t(`inventory.status.${status}`)}
      </Badge>
      <span className="text-sm text-muted-foreground">
        {checkedAt
          ? t(stale ? 'inventory.status.staleSince' : 'inventory.status.checked', {
              when: formatAgo(checkedAt),
            })
          : t('inventory.status.neverChecked')}
      </span>
    </span>
  );
}

export function AvailabilityLine({ item }: { item: AssetAvailability | undefined }) {
  if (!item) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 text-sm">
      <span className="text-muted-foreground">{item.monitorName}:</span>
      <StatusLine status={item.status} stale={item.stale} checkedAt={item.checkedAt} />
    </span>
  );
}

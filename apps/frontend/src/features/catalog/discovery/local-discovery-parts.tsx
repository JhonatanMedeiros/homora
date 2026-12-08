import { Container, RefreshCw } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@homora/ui/empty';
import { t } from '@/i18n';

/** Shown when local discovery is switched off on the server. */
export function LocalDiscoveryOff() {
  return (
    <Empty className="rounded-lg border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Container aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{t('discovery.localOffTitle')}</EmptyTitle>
        <EmptyDescription>{t('discovery.localOffHint')}</EmptyDescription>
      </EmptyHeader>
      <p className="max-w-[60ch] text-sm text-muted-foreground">{t('discovery.disabled')}</p>
    </Empty>
  );
}

/** Shown when the scan found nothing to suggest. */
export function LocalDiscoveryNone() {
  return (
    <Empty className="rounded-lg border">
      <EmptyHeader>
        <EmptyTitle>{t('discovery.none')}</EmptyTitle>
        <EmptyDescription>{t('discovery.labelsHint')}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

/** The button that scans the containers again. */
export function RescanButton({ busy, onRescan }: { busy: boolean; onRescan: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onRescan}>
      <RefreshCw data-icon="inline-start" />
      {t('discovery.rescan')}
    </Button>
  );
}

/** How many containers were scanned and how many are new, with the rescan button. */
export function LocalDiscoveryScanBar({
  scanned,
  newCount,
  busy,
  onRescan,
}: {
  scanned: number;
  newCount: number;
  busy: boolean;
  onRescan: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">
        {t('discovery.scanned', { count: scanned })}{' '}
        {newCount > 0 && (
          <span className="font-mono text-foreground">
            · {t('discovery.newCount', { count: newCount })}
          </span>
        )}
      </p>
      <RescanButton busy={busy} onRescan={onRescan} />
    </div>
  );
}

import { RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@homora/ui/empty';
import { Skeleton } from '@homora/ui/skeleton';
import { useWidgetHost } from '../../../ui/host.js';
import type { PublicIpReading } from './use-public-ip-reading.js';

type Waiting = Exclude<PublicIpReading, { status: 'ready' }>;

/** What stands in for the addresses until they are read: waiting for consent, loading, failures. */
export function PublicIpStatus({ reading }: { reading: Waiting }) {
  const { t } = useWidgetHost();
  if (reading.status === 'opt-in-pending') {
    return (
      <Empty className="gap-2 p-3 md:p-3">
        <EmptyHeader>
          <EmptyMedia>
            <ShieldAlert aria-hidden="true" className="size-5 text-muted-foreground" />
          </EmptyMedia>
          <EmptyDescription className="text-sm">
            {t('publicIpWidget.optInPending')}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (reading.status === 'loading') {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('publicIpWidget.loading')}</span>
        <div aria-hidden="true" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-5 w-16 motion-reduce:animate-none" />
            <Skeleton className="h-7 w-16 motion-reduce:animate-none" />
          </div>
          <Skeleton className="h-12 w-full motion-reduce:animate-none" />
        </div>
      </div>
    );
  }

  if (reading.status === 'policy-blocked') {
    return (
      <div className="flex min-w-0 items-start justify-between gap-2">
        <p role="alert" className="min-w-0 break-words text-sm text-destructive">
          {t('publicIpWidget.policyBlocked')}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          aria-label={t('publicIpWidget.refresh')}
          onClick={reading.refresh}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
    );
  }

  if (reading.status === 'error') {
    return (
      <div className="flex min-w-0 items-start justify-between gap-2">
        <p role="alert" className="min-w-0 break-words text-sm text-destructive">
          {t('publicIpWidget.error')}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          aria-label={t('publicIpWidget.refresh')}
          onClick={reading.refresh}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
    );
  }
  return null;
}

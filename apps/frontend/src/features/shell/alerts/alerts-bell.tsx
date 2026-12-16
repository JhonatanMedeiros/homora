import { useState } from 'react';
import { Bell, ChevronRight } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { t } from '@/i18n/index';
import { AlertsEmpty, AlertsError, AlertsHeader } from './alerts-bell-parts';
import { AlertsList } from './alerts-bell-list';
import { useAlertsInbox } from './use-alerts-inbox';
import { usePendingProposals } from '@/features/agents/use-pending-proposals';

export function AlertsBell({
  onService,
  onProposals,
}: {
  onService: (id: number, probe: boolean) => void;
  onProposals?: () => void;
}) {
  const pendingProposals = usePendingProposals('bell', true);
  const [open, setOpen] = useState(false);
  const { data, error, busyKey, busy, heading, load, mark } = useAlertsInbox();
  const total = (data?.unread ?? 0) + pendingProposals;
  const label = error
    ? t(error === 'action' ? 'bell.actionError' : 'bell.error')
    : data
      ? total
        ? t('bell.count', { count: total })
        : t('bell.none')
      : t('bell.loading');
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) void load();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label={label}
          title={label}
          className="relative px-2.5"
        >
          <Bell aria-hidden="true" />
          {total > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-1 right-0.5 min-w-4 rounded-full bg-primary px-1 text-center font-mono text-[11px] leading-4 font-semibold text-primary-foreground tabular-nums"
            >
              {total}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={t('bell.title')}
        align="end"
        className="w-[min(25rem,calc(100vw-2rem))] gap-0 p-0"
      >
        <AlertsHeader
          heading={heading}
          unread={data?.unread}
          disabled={busy || !data?.unread}
          marking={busyKey === 'all'}
          onReadAll={() => void mark('all', 'all')}
        />
        <div className="max-h-[min(60vh,32rem)] overflow-y-auto p-1.5">
          {error && <AlertsError error={error} onRetry={() => void load()} />}
          {pendingProposals > 0 && onProposals && (
            <Button
              variant="outline"
              className="mb-1.5 h-auto min-h-10 w-full justify-between whitespace-normal border-primary/40 bg-primary/10 text-left font-normal"
              onClick={() => {
                setOpen(false);
                onProposals();
              }}
            >
              {t('bell.proposals', { count: pendingProposals })}
              <ChevronRight aria-hidden="true" />
            </Button>
          )}
          <AlertsEmpty
            loading={!data && !error}
            empty={!!data && data.items.length === 0 && !pendingProposals && !error}
          />
          <AlertsList
            items={data?.items}
            busy={busy}
            busyKey={busyKey}
            onService={(item, serviceId) => {
              setOpen(false);
              onService(serviceId, item.probe === true);
              if (item.readAt === null) void mark(item.id, null);
            }}
            onDone={() => void load()}
            onRead={(id) => void mark(id, String(id))}
          />
        </div>
        {data?.nextBefore && (
          <div className="flex justify-center border-t p-1.5">
            <Button variant="ghost" size="sm" onClick={() => void load(data.nextBefore!)}>
              {t('bell.more')}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

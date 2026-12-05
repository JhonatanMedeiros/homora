import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ChevronRight } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Badge } from '@homora/ui/badge';
import { Spinner } from '@homora/ui/spinner';
import { Empty, EmptyDescription, EmptyHeader } from '@homora/ui/empty';
import { RowListSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { usePendingProposals } from '@/features/agents/use-pending-proposals';
import { inbox, type InboxPage as Result } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { usePolling } from '@/hooks/use-polling';
import { AutoApprovalRow } from './auto-approval-row';
import { NotificationRow } from './notification-row';
import { formatWhen } from './notification-time';

export function AlertsBell({
  onService,
  onProposals,
}: {
  onService: (id: number, probe: boolean) => void;
  onProposals?: () => void;
}) {
  const pendingProposals = usePendingProposals('bell', true);
  const [data, setData] = useState<Result>();
  const [error, setError] = useState<'load' | 'action' | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const busy = busyKey !== null;
  const [open, setOpen] = useState(false);
  const generation = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async (before?: number) => {
    const current = ++generation.current;
    try {
      const next = await api.request(inbox.list, { query: { limit: 20, before } });
      if (!Array.isArray(next.items) || typeof next.unread !== 'number') throw new TypeError();
      if (current !== generation.current) return;
      setData((previous) =>
        before && previous ? { ...next, items: [...previous.items, ...next.items] } : next,
      );
      setError(null);
    } catch {
      if (current === generation.current) {
        setError('load');
      }
    }
  }, []);
  usePolling(() => load(), 15_000);
  useEffect(() => {
    const counter = generation;
    return () => {
      counter.current++;
    };
  }, []);
  /** `key` names the control that was pressed (it shows the spinner); null marks without one. */
  async function mark(id: number | 'all', key: string | null) {
    setBusyKey(key ?? '');
    generation.current++;
    try {
      await (id === 'all'
        ? api.request(inbox.readAll)
        : api.request(inbox.read, { params: { id } }));
      if (key !== null) heading.current?.focus();
      await load();
    } catch {
      setError('action');
    } finally {
      setBusyKey(null);
    }
  }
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
              className="absolute top-1 right-0.5 min-w-4 rounded-full bg-destructive px-1 text-center font-mono text-[0.625rem] leading-4 text-white"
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
        <div className="flex items-center justify-between gap-2 border-b py-2 pr-2 pl-4">
          <div className="flex min-w-0 items-center gap-2">
            <h2 ref={heading} tabIndex={-1} className="font-semibold">
              {t('bell.title')}
            </h2>
            {!!data?.unread && (
              <Badge variant="secondary">{t('bell.unreadCount', { count: data.unread })}</Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy || !data?.unread}
            onClick={() => void mark('all', 'all')}
          >
            {busyKey === 'all' ? <Spinner /> : <CheckCheck aria-hidden="true" />}
            <span className="max-sm:sr-only">{t('bell.readAll')}</span>
          </Button>
        </div>
        <div className="max-h-[min(60vh,32rem)] overflow-y-auto p-1.5">
          {error && (
            <Alert variant="destructive" className="mb-1.5">
              <AlertDescription>
                {t(error === 'action' ? 'bell.actionError' : 'bell.error')}
              </AlertDescription>
              <Button variant="outline" size="sm" onClick={() => void load()}>
                {t('bell.retry')}
              </Button>
            </Alert>
          )}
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
          {!data && !error && <RowListSkeleton label={t('bell.loading')} rows={2} />}
          {data && data.items.length === 0 && !pendingProposals && !error && (
            <Empty>
              <EmptyHeader>
                <EmptyDescription>{t('bell.empty')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          <ul className="flex flex-col gap-0.5">
            {data?.items.map((item) =>
              item.kind === 'auto-approved' ? (
                <AutoApprovalRow
                  key={item.id}
                  item={{ ...item, proposalId: item.proposalId ?? null }}
                  when={formatWhen(item.confirmedAt)}
                  busy={busy}
                  onDone={() => void load()}
                  onRead={() => void mark(item.id, String(item.id))}
                />
              ) : (
                <NotificationRow
                  key={item.id}
                  item={item}
                  busy={busy}
                  pressed={busyKey === String(item.id)}
                  onOpen={(serviceId) => {
                    setOpen(false);
                    onService(serviceId, item.probe === true);
                    if (item.readAt === null) void mark(item.id, null);
                  }}
                  onRead={() => void mark(item.id, String(item.id))}
                />
              ),
            )}
          </ul>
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

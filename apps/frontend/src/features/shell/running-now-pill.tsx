import { useState } from 'react';
import { Activity, ChevronRight, Wrench } from 'lucide-react';
import { heartbeatRoutes, maintenance } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { cn } from '@homora/ui/lib/utils';
import { useNow } from '@/hooks/use-now';
import { formatDuration } from '@/lib/failure-text';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import type { NavId } from './app-nav';

type ActiveItem = {
  id: string;
  kind: 'maintenance' | 'heartbeat';
  title: string;
  subtitle: string;
  overdue?: boolean;
  target: NavId;
};

/**
 * Quiet header pill that appears only while background operations are active (maintenance windows
 * in progress or live heartbeat runs) and opens a compact popover with quick jumps.
 */
export function RunningNowPill({ onNavigate }: { onNavigate: (id: NavId) => void }) {
  const [open, setOpen] = useState(false);
  const now = useNow();
  const maintenanceQuery = useApiQuery(maintenance.list, undefined, { refetchInterval: 60_000 });
  const heartbeatsQuery = useApiQuery(heartbeatRoutes.list, undefined, { refetchInterval: 60_000 });

  const items: ActiveItem[] = [];
  for (const window of maintenanceQuery.data?.windows ?? []) {
    if (window.startsAt <= now && window.endsAt > now) {
      items.push({
        id: `maint:${window.id}`,
        kind: 'maintenance',
        title: window.note || t('runningNow.maintenance'),
        subtitle: t('runningNow.maintenanceUntil', {
          duration: formatDuration(window.endsAt - now),
        }),
        target: 'maintenance',
      });
    }
  }
  for (const hb of heartbeatsQuery.data ?? []) {
    for (const run of hb.runs) {
      const overdue = now > run.deadline;
      items.push({
        id: `hb:${hb.id}:${run.id}`,
        kind: 'heartbeat',
        title: t('runningNow.heartbeatRun', { name: hb.name }),
        subtitle: overdue
          ? t('runningNow.heartbeatOverdue', { duration: formatDuration(now - run.deadline) })
          : t('runningNow.heartbeatDeadline', { duration: formatDuration(run.deadline - now) }),
        overdue,
        target: 'heartbeats',
      });
    }
  }

  if (items.length === 0) return null;

  const label =
    items.length === 1
      ? t('runningNow.label.one')
      : t('runningNow.label.other', { count: items.length });
  const pill =
    items.length === 1
      ? t('runningNow.pill.one')
      : t('runningNow.pill.other', { count: items.length });
  const hasOverdue = items.some((item) => item.overdue);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={label}
          data-homora="running-now-pill"
          className="h-9 gap-1.5 rounded-full border-sidebar-border bg-sidebar-accent/40 px-2.5 text-xs font-medium text-sidebar-foreground shadow-none hover:bg-sidebar-accent"
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-2 shrink-0 rounded-full motion-safe:animate-pulse',
              hasOverdue ? 'bg-warning' : 'bg-info',
            )}
          />
          <span className="font-mono tabular-nums sm:hidden">{items.length}</span>
          <span className="hidden tabular-nums sm:inline">{pill}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={t('runningNow.title')}
        align="end"
        className="w-[min(21rem,calc(100vw-2rem))] gap-0 p-0"
      >
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t('runningNow.title')}
          </p>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {items.length}
          </span>
        </div>
        <ul className="m-0 flex max-h-72 list-none flex-col divide-y overflow-y-auto p-1">
          {items.map((item) => (
            <li key={item.id}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setOpen(false);
                  onNavigate(item.target);
                }}
                className="h-auto w-full justify-between gap-2 px-2.5 py-2 text-left font-normal whitespace-normal"
              >
                <span className="flex min-w-0 items-start gap-2">
                  {item.kind === 'maintenance' ? (
                    <Wrench aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-info" />
                  ) : (
                    <Activity
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 size-3.5 shrink-0',
                        item.overdue ? 'text-warning' : 'text-info',
                      )}
                    />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-xs font-medium text-foreground">
                      {item.title}
                    </span>
                    <span
                      className={cn(
                        'font-mono text-[11px] tabular-nums',
                        item.overdue ? 'text-warning' : 'text-muted-foreground',
                      )}
                    >
                      {item.subtitle}
                    </span>
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground"
                />
              </Button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

import { useEffect, useState } from 'react';
import { ArrowRight, Bot, CalendarClock, Clock, X } from 'lucide-react';
import type { Incident, Maintenance } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { formatDuration } from '@/lib/failure-text';
import { t } from '@/i18n';
import {
  AWAY_MIN_MS,
  buildAwaySummary,
  readLastVisit,
  writeLastVisit,
  type AwayItem,
} from './away-summary-model';

type Props = {
  openIncidents: Record<number, Incident> | undefined;
  maintenanceWindows: Maintenance[];
  pendingProposals: number;
  now: number;
  onNavigate: (path: string) => void;
};

function itemCopy(item: AwayItem): { text: string; action: string } {
  if (item.kind === 'incidents') {
    return {
      text:
        item.count === 1
          ? t('away.incidents.one')
          : t('away.incidents.other', { count: item.count }),
      action: t('away.incidents.action'),
    };
  }
  if (item.kind === 'maintenance') {
    const active = item.activeCount ?? 0;
    const text =
      active > 0
        ? active === 1
          ? t('away.maintenance.activeOne')
          : t('away.maintenance.activeOther', { count: active })
        : item.count === 1
          ? t('away.maintenance.doneOne')
          : t('away.maintenance.doneOther', { count: item.count });
    return { text, action: t('away.maintenance.action') };
  }
  return {
    text:
      item.count === 1 ? t('away.proposals.one') : t('away.proposals.other', { count: item.count }),
    action: t('away.proposals.action'),
  };
}

function ItemMark({ kind }: { kind: AwayItem['kind'] }) {
  if (kind === 'incidents') {
    return <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-destructive" />;
  }
  if (kind === 'maintenance') {
    return <CalendarClock aria-hidden="true" className="size-3.5 shrink-0 text-info" />;
  }
  return <Bot aria-hidden="true" className="size-3.5 shrink-0 text-accent-text" />;
}

/**
 * Calm "While you were away" recap shown on Home when returning after an hour or more and real
 * items need attention. Works without Proxmox or AI agents and stays hidden when everything is calm.
 */
export function AwaySummary({
  openIncidents,
  maintenanceWindows,
  pendingProposals,
  now,
  onNavigate,
}: Props) {
  const [awaySince, setAwaySince] = useState<number | null>(() => {
    const previous = readLastVisit();
    const current = Date.now();
    if (previous === null || current - previous < AWAY_MIN_MS) {
      writeLastVisit(current);
      return null;
    }
    return previous;
  });

  useEffect(() => {
    const stamp = () => {
      if (awaySince === null) writeLastVisit(Date.now());
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stamp();
    };
    window.addEventListener('pagehide', stamp);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', stamp);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [awaySince]);

  const summary = buildAwaySummary({
    since: awaySince,
    now,
    openIncidents,
    maintenanceWindows,
    pendingProposals,
  });

  if (!summary) return null;

  const acknowledge = () => {
    writeLastVisit(Date.now());
    setAwaySince(null);
  };

  return (
    <section
      aria-label={t('away.title')}
      data-homora="away-summary"
      className="rounded-lg border border-border border-l-2 border-l-primary bg-card"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Clock aria-hidden="true" className="size-4 shrink-0 text-accent-text" />
          <h2 className="text-sm font-semibold">{t('away.title')}</h2>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {t('away.elapsed', { duration: formatDuration(summary.elapsedMs) })}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={acknowledge}
          aria-label={t('away.dismiss')}
          className="shrink-0 text-muted-foreground hover:text-foreground pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <ul className="m-0 flex list-none flex-col divide-y divide-border/60 border-t border-border/60 p-0">
        {summary.items.map((item) => {
          const copy = itemCopy(item);
          return (
            <li
              key={item.kind}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <ItemMark kind={item.kind} />
                <span className="min-w-0">{copy.text}</span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  acknowledge();
                  onNavigate(item.target);
                }}
                className="h-8 gap-1 px-2 text-xs font-medium text-accent-text hover:text-accent-text pointer-coarse:min-h-11"
              >
                {copy.action}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

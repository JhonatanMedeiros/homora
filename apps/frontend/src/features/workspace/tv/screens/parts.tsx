import type { ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { StatusLight } from '@/components/status-light';
import { STATE_LABEL, STATE_ORDER } from '@/features/workspace/states';
import { formatNumber, t } from '@/i18n';
import type { TvMonitor, TvState } from '../profiles/index';
import { reasonText } from '@/lib/failure-text';

const LIGHT: Record<TvState, 'available' | 'unavailable' | 'degraded' | 'maintenance' | 'unknown'> =
  {
    ok: 'available',
    down: 'unavailable',
    degraded: 'degraded',
    maintenance: 'maintenance',
    unknown: 'unknown',
  };

const STATE_VALUE_TONE: Record<TvState, string> = {
  ok: 'text-success',
  down: 'text-destructive',
  degraded: 'text-warning',
  maintenance: 'text-primary',
  unknown: 'text-foreground',
};

const STATE_DOT_TONE: Record<TvState, string> = {
  ok: 'bg-success',
  down: 'bg-destructive',
  degraded: 'bg-warning',
  maintenance: 'bg-primary',
  unknown: 'bg-muted-foreground/50',
};

const ROW_ACCENT: Partial<Record<TvState, string>> = {
  down: 'border-l-2 border-l-destructive',
  degraded: 'border-l-2 border-l-warning',
  maintenance: 'border-l-2 border-l-primary',
};

export function Light({ state }: { state: TvState }) {
  return <StatusLight state={LIGHT[state]} label={t(STATE_LABEL[state])} />;
}

/** Distance-readable state counts shared by the TV Overview and anonymous Services screens. */
export function StateCountList({ counts }: { counts: Record<TvState, number> }) {
  return (
    <ul className="flex flex-wrap gap-x-8 gap-y-3">
      {STATE_ORDER.map((state) => {
        const value = counts[state];
        return (
          <li key={state} className="flex flex-col gap-0.5">
            <span
              className={cn(
                'text-4xl font-semibold tabular-nums',
                value > 0 ? STATE_VALUE_TONE[state] : 'text-muted-foreground',
              )}
            >
              {formatNumber(value)}
            </span>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <span
                aria-hidden="true"
                className={cn('size-2 rounded-full', STATE_DOT_TONE[state])}
              />
              {t(STATE_LABEL[state])}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A block that moves to the next page whole. */
export function Block({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mb-3 break-inside-avoid', className)}>{children}</div>;
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <Block className={cn('rounded-xl border bg-card p-4', className)}>{children}</Block>;
}

export function Subheading({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-2 break-after-avoid text-sm font-medium text-muted-foreground">{children}</h2>
  );
}

export function MonitorRow({ monitor }: { monitor: TvMonitor }) {
  const detail = [
    monitor.error && reasonText(monitor.error.reason, monitor.error.httpStatus),
    monitor.address,
    monitor.description,
  ].filter(Boolean);
  return (
    <Panel className={cn('flex flex-col gap-1 p-3', ROW_ACCENT[monitor.state])}>
      <div className="flex items-center justify-between gap-3">
        {monitor.name !== null && (
          <span className="min-w-0 truncate font-medium">{monitor.name}</span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-3 text-sm">
          {monitor.latencyMs !== null && monitor.state !== 'down' && (
            <span className="font-mono text-muted-foreground tabular-nums">
              {Math.round(monitor.latencyMs)} ms
            </span>
          )}
          <Light state={monitor.state} />
        </span>
      </div>
      {detail.length > 0 && (
        <p className="text-sm break-words text-muted-foreground">{detail.join(' · ')}</p>
      )}
    </Panel>
  );
}

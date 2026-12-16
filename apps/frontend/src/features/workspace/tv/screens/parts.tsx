import type { ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { StatusLight } from '@/components/status-light';
import { STATE_LABEL } from '@/features/workspace/states';
import { t } from '@/i18n';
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

export function Light({ state }: { state: TvState }) {
  return <StatusLight state={LIGHT[state]} label={t(STATE_LABEL[state])} />;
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
    <Panel className="flex flex-col gap-1 p-3">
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

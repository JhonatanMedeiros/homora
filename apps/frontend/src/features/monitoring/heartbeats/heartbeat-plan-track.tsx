import type { Heartbeat } from '@homora/contracts';
import { cn } from '@homora/ui/lib/utils';
import { formatDuration } from '@/lib/failure-text';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';

function clampPct(value: number) {
  return Math.max(0, Math.min(100, Math.round(value * 1000) / 10));
}

function plannedSpanMs(heartbeat: Heartbeat) {
  if (heartbeat.schedule.kind === 'interval')
    return Math.max(60_000, heartbeat.schedule.intervalMs);
  if (heartbeat.schedule.kind === 'times')
    return Math.max(60_000, Math.round((24 * 60 * 60_000) / heartbeat.schedule.times.length));
  return Math.max(60 * 60_000, heartbeat.toleranceMs * 4);
}

/**
 * Plan-vs-actual visual track for an enabled heartbeat: a dashed ghost marks the planned cadence,
 * a subtle zone marks the tolerance window, and actual elapsed progress turns amber inside the
 * grace window or red when overdue / missed.
 */
export function HeartbeatPlanTrack({
  heartbeat,
  now: fixedNow,
}: {
  heartbeat: Heartbeat;
  now?: number;
}) {
  const clock = useNow();
  const now = fixedNow ?? clock;
  if (!heartbeat.enabled) return null;

  const spanMs = plannedSpanMs(heartbeat);
  const start = heartbeat.nextAt - spanMs;
  const graceMs = Math.max(0, heartbeat.nextDeadline - heartbeat.nextAt);
  const totalMs = Math.max(1, spanMs + graceMs);
  const plannedEndPct = clampPct(spanMs / totalMs);
  const elapsedMs = Math.max(0, now - start);
  const actualPct = clampPct(elapsedMs / totalMs);
  const hasMissed = heartbeat.conditions.some((item) => item.kind === 'missed');
  const state: 'on-time' | 'grace' | 'overdue' =
    hasMissed || now > heartbeat.nextDeadline
      ? 'overdue'
      : now > heartbeat.nextAt
        ? 'grace'
        : 'on-time';

  const statusText =
    state === 'overdue'
      ? t('heartbeat.track.overdue')
      : state === 'grace'
        ? t('heartbeat.track.overrun')
        : t('heartbeat.track.onTime');
  const timingText =
    now <= heartbeat.nextDeadline
      ? t('heartbeat.track.remaining', { duration: formatDuration(heartbeat.nextDeadline - now) })
      : t('heartbeat.track.late', { duration: formatDuration(now - heartbeat.nextDeadline) });

  const baseFillPct = Math.min(actualPct, plannedEndPct);
  const overrunPct = Math.max(0, actualPct - plannedEndPct);

  return (
    <div
      data-homora="heartbeat-plan-track"
      data-track-state={state}
      className="flex flex-col gap-1.5 rounded-md border bg-muted/25 px-2.5 py-2"
      aria-label={`${t('heartbeat.track.label')}: ${statusText} (${timingText})`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className={cn(
            'font-medium',
            state === 'overdue' && 'text-destructive',
            state === 'grace' && 'text-warning',
            state === 'on-time' && 'text-muted-foreground',
          )}
        >
          {statusText}
        </span>
        <span className="font-mono text-muted-foreground tabular-nums">{timingText}</span>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-sm bg-muted">
        {/* Planned ghost window */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 border-r border-dashed border-foreground/40"
          style={{ width: `${plannedEndPct}%` }}
        />
        {/* Actual progress inside planned window */}
        <div
          aria-hidden="true"
          className={cn(
            'absolute inset-y-0 left-0 transition-[width]',
            state === 'overdue' ? 'bg-destructive/80' : 'bg-primary/75',
          )}
          style={{ width: `${baseFillPct}%` }}
        />
        {/* Overrun segment inside grace / past deadline */}
        {overrunPct > 0 && (
          <div
            aria-hidden="true"
            className={cn(
              'absolute inset-y-0 transition-[width]',
              state === 'overdue' ? 'bg-destructive' : 'bg-warning',
            )}
            style={{ left: `${plannedEndPct}%`, width: `${overrunPct}%` }}
          />
        )}
      </div>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{t('heartbeat.track.planned')}</span>
        {graceMs > 0 && <span>{t('heartbeat.track.grace')}</span>}
      </div>
    </div>
  );
}

/** Visual runtime bar for one active heartbeat execution against its deadline. */
export function HeartbeatRunTrack({
  run,
  now: fixedNow,
}: {
  run: Heartbeat['runs'][number];
  now?: number;
}) {
  const clock = useNow();
  const now = fixedNow ?? clock;
  const totalMs = Math.max(1, run.deadline - run.startedAt);
  const elapsedMs = Math.max(0, now - run.startedAt);
  const pct = clampPct(elapsedMs / totalMs);
  const overdue = now > run.deadline;
  const near = !overdue && pct >= 80;
  return (
    <div
      data-homora="heartbeat-run-track"
      className="flex flex-col gap-1 rounded-md border bg-muted/25 px-2.5 py-1.5"
      aria-label={t('heartbeat.track.runLabel', { id: run.id })}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono break-all text-foreground">{run.id}</span>
        <span
          className={cn(
            'font-mono tabular-nums',
            overdue ? 'text-destructive' : near ? 'text-warning' : 'text-muted-foreground',
          )}
        >
          {overdue
            ? t('heartbeat.track.late', { duration: formatDuration(now - run.deadline) })
            : t('heartbeat.track.remaining', { duration: formatDuration(run.deadline - now) })}
        </span>
      </div>
      <div className="relative h-1.5 w-full overflow-hidden rounded-sm bg-muted">
        <div
          aria-hidden="true"
          className={cn(
            'h-full transition-[width]',
            overdue ? 'bg-destructive' : near ? 'bg-warning' : 'bg-info',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

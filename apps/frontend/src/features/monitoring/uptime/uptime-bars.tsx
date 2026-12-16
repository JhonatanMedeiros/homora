import { useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { type MonitorSettings, type UptimeSummary } from '@homora/shared';
import { X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { cn } from '@homora/ui/lib/utils';
import { barState, miniBarPaths } from '@/features/monitoring/uptime/uptime-view';

import { BAR_COLOR, formatPct, rangeLabel, summaryText, describeBucket } from './uptime-format';

/** Availability percentage for the selected period, or a dash while there is too little data. */
export function UptimePercent({ summary }: { summary?: UptimeSummary }) {
  if (!summary) return null;
  return (
    <span
      title={summary.uptimePct === null ? t('uptime.noneHint') : summaryText(summary)}
      className="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums"
    >
      <span className="sr-only">{t('uptime.label', { range: rangeLabel(summary.range) })}: </span>
      {formatPct(summary.uptimePct)}
    </span>
  );
}

/**
 * A quiet, non-interactive version of the bucket bar for dense tiles: no tooltip and no focus stop,
 * because the percentage and the status next to it already say the same in words. One path per
 * color, because a page of these with an element per bucket makes every restyle slow.
 */
export function UptimeMiniBar({
  summary,
  monitor,
}: {
  summary?: UptimeSummary;
  monitor?: Pick<MonitorSettings, 'degradedLatencyMs'>;
}) {
  if (!summary) return <span className="min-w-0 flex-1" aria-hidden="true" />;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${summary.buckets.length * 4 - 1} 2`}
      preserveAspectRatio="none"
      className="h-1.5 min-w-0 flex-1"
    >
      {miniBarPaths(summary.buckets.map((bucket) => barState(bucket, monitor))).map(
        ({ fill, d }) => (
          <path key={fill} className={fill} d={d} />
        ),
      )}
    </svg>
  );
}

type UptimeBarsProps = {
  summary: UptimeSummary;
  monitor?: Pick<MonitorSettings, 'degradedLatencyMs'>;
  /** Start and end labels under the bar. The card leaves them out; the drawer shows them. */
  axis?: boolean;
};

export function UptimeBars({ summary, monitor, axis = true }: UptimeBarsProps) {
  const range = summary.range;
  const count = summary.buckets.length;
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const detailId = useId();
  const states = summary.buckets.map((bucket) => barState(bucket, monitor));
  const indexAt = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.min(
      count - 1,
      Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * count)),
    );
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = count - 1;
    const from = selected ?? last + 1;
    const next =
      event.key === 'ArrowLeft'
        ? Math.max(0, from - 1)
        : event.key === 'ArrowRight'
          ? Math.min(last, from + 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : event.key === 'Escape'
                ? null
                : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
  };
  const shown = hover ?? null;
  const tip =
    shown === null ? null : describeBucket(summary.buckets[shown]!, states[shown]!, range);
  const picked =
    selected === null ? null : describeBucket(summary.buckets[selected]!, states[selected]!, range);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <div
          ref={ref}
          role="group"
          tabIndex={0}
          aria-label={`${summaryText(summary)}. ${t('uptime.bar.group', { range: rangeLabel(range) })}`}
          aria-describedby={picked ? detailId : undefined}
          className="flex h-6 w-full cursor-pointer items-stretch gap-px rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-8"
          onPointerMove={(event) =>
            event.pointerType === 'mouse' && setHover(indexAt(event.clientX))
          }
          onPointerLeave={() => setHover(null)}
          onClick={(event: MouseEvent<HTMLDivElement>) => {
            const index = indexAt(event.clientX);
            setSelected((current) => (current === index ? null : index));
          }}
          onKeyDown={onKeyDown}
        >
          {summary.buckets.map((bucket, index) => (
            <span
              key={bucket.start}
              data-state={states[index]}
              className={cn(
                'min-w-px flex-1 rounded-[1px]',
                BAR_COLOR[states[index]!],
                (hover === index || selected === index) &&
                  'outline-2 outline-offset-1 outline-foreground',
              )}
            />
          ))}
        </div>
        {tip && shown !== null && (
          <div
            role="tooltip"
            style={{ left: `${((shown + 0.5) / count) * 100}%` }}
            className={cn(
              'pointer-events-none absolute bottom-full z-30 mb-2 w-max max-w-64 rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md',
              shown < count * 0.2
                ? '-translate-x-[10%]'
                : shown > count * 0.8
                  ? '-translate-x-[90%]'
                  : '-translate-x-1/2',
            )}
          >
            <div className="font-mono tabular-nums">{tip.when}</div>
            <div className="font-medium">{tip.label}</div>
            {tip.facts.map((fact) => (
              <div key={fact} className="text-muted-foreground">
                {fact}
              </div>
            ))}
          </div>
        )}
      </div>
      {axis && (
        <div
          aria-hidden="true"
          className="flex justify-between font-mono text-[0.6875rem] text-muted-foreground"
        >
          <span>{t('uptime.axis.start', { range: rangeLabel(range) })}</span>
          <span>{t('uptime.axis.now')}</span>
        </div>
      )}
      <div aria-live="polite">
        {picked && selected !== null && (
          <div
            id={detailId}
            data-slot="bar-detail"
            className="flex items-start justify-between gap-2 rounded-md bg-muted px-2.5 py-1.5 text-xs"
          >
            <div className="min-w-0">
              <div className="font-mono tabular-nums">{picked.when}</div>
              <div>
                <span className="font-medium">{picked.label}</span>
                {picked.facts.length > 0 && (
                  <span className="text-muted-foreground"> · {picked.facts.join(' · ')}</span>
                )}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="-my-1 -mr-1.5 size-6 shrink-0"
              aria-label={t('uptime.bar.clear')}
              onClick={() => setSelected(null)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

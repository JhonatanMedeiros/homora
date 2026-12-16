import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Incident, LatencySeries, UptimeRange } from '@homora/shared';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@homora/ui/tooltip';
import { formatNumber, formatTime, t } from '@/i18n';
import { CHART, latencyGeometry, type LatencyBar, type LatencyGeometry } from './detail-view';
import { ms, shortDate } from './detail-format';

type Props = {
  series: LatencySeries;
  incidents: Incident[];
  limit: number | null;
  now: number;
  range: UptimeRange;
};

/** What one period says, for the tooltip and for a screen reader. */
function periodText(series: LatencySeries, bar: LatencyBar, range: UptimeRange) {
  const point = series.points[bar.index]!;
  const time = formatTime(point.start);
  const text = t('detail.latency.period', {
    time: range === '24h' ? time : `${shortDate(point.start)} ${time}`,
    p50: ms(point.p50),
    p95: ms(point.p95),
    max: ms(point.max),
    checks: point.checks,
  });
  return bar.overY === null ? text : `${text} · ${t('detail.latency.above')}`;
}

/** Which period is being read: by pointer, touch or the arrow keys. */
function useActivePeriod(bars: LatencyBar[]) {
  const [active, setActive] = useState<number | null>(null);
  const last = bars.length - 1;
  const position = active === null ? null : Math.min(active, last);
  const pick = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    const x = CHART.left + ((event.clientX - box.left) / box.width) * (CHART.width - CHART.left);
    let nearest = 0;
    bars.forEach((bar, index) => {
      if (Math.abs(bar.x - x) < Math.abs(bars[nearest]!.x - x)) nearest = index;
    });
    setActive(nearest);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const from = position ?? last;
    const to: Record<string, number> = {
      ArrowLeft: from - 1,
      ArrowDown: from - 1,
      ArrowRight: from + 1,
      ArrowUp: from + 1,
      Home: 0,
      End: last,
    };
    if (event.key === 'Escape') return setActive(null);
    const next = to[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(Math.max(next, 0), last));
  };
  return {
    position,
    handlers: {
      onKeyDown,
      onPointerMove: pick,
      onPointerDown: pick,
      onPointerLeave: (event: PointerEvent) => {
        // A finger "leaves" as soon as it is lifted; its reading stays until focus moves away.
        if (event.pointerType === 'mouse') setActive(null);
      },
      onFocus: () => setActive((current) => current ?? last),
      onBlur: () => setActive(null),
    },
  };
}

function Grid({ geometry, range }: { geometry: LatencyGeometry; range: UptimeRange }) {
  const { width, height, left } = CHART;
  return (
    <>
      <g className="stroke-border" strokeWidth="1">
        {geometry.ticks.map((tick) => (
          <line key={tick.ms} x1={left} x2={width} y1={tick.y} y2={tick.y} />
        ))}
      </g>
      <g className="fill-muted-foreground font-mono text-[11px]">
        {geometry.ticks.map((tick) => (
          <text key={tick.ms} x="0" y={tick.y + 4}>
            {tick.ms === 0 ? `0 ms` : formatNumber(Math.round(tick.ms))}
          </text>
        ))}
        {geometry.axis.map((tick, index) => (
          <text
            key={tick.x}
            x={tick.x}
            y={height - 8}
            textAnchor={
              index === 0 ? 'start' : index === geometry.axis.length - 1 ? 'end' : 'middle'
            }
          >
            {range === '24h' ? formatTime(tick.at) : shortDate(tick.at)}
          </text>
        ))}
      </g>
      {geometry.incidents.map((item) => (
        <rect
          key={item.x}
          x={item.x}
          y={CHART.top}
          width={item.width}
          height={CHART.bottom - CHART.top}
          className="fill-destructive"
          opacity=".18"
        />
      ))}
      {geometry.thresholdY !== null && (
        <line
          x1={left}
          x2={width}
          y1={geometry.thresholdY}
          y2={geometry.thresholdY}
          className="stroke-warning"
          strokeWidth="1"
          strokeDasharray="5 5"
        />
      )}
    </>
  );
}

function RangeBar({ bar, half }: { bar: LatencyBar; half: number }) {
  return (
    <g strokeWidth="2">
      <line x1={bar.x} x2={bar.x} y1={bar.p50Y} y2={bar.p95Y} className="stroke-info" />
      {bar.overY !== null && (
        <line x1={bar.x} x2={bar.x} y1={bar.overY} y2={bar.p95Y} className="stroke-warning" />
      )}
      <line
        x1={bar.x - half}
        x2={bar.x + half}
        y1={bar.p95Y}
        y2={bar.p95Y}
        className={bar.overY === null ? 'stroke-info' : 'stroke-warning'}
      />
      <line
        x1={bar.x - half}
        x2={bar.x + half}
        y1={bar.p50Y}
        y2={bar.p50Y}
        className={bar.medianOver ? 'stroke-warning' : 'stroke-primary'}
      />
    </g>
  );
}

/**
 * Latency per period as ranges, like a blood pressure chart: median at the bottom, p95 at the top.
 * The plot is one slider, so the periods are a single tab stop read with the arrow keys.
 */
export function LatencyRangeChart({ series, incidents, limit, now, range }: Props) {
  const geometry = latencyGeometry(series, incidents, limit, now);
  const { bars, halfWidth } = geometry;
  const { position, handlers } = useActivePeriod(bars);
  const active = position === null ? undefined : bars[position];
  const read = active ?? bars.at(-1);
  const { width, height, left, top, bottom } = CHART;
  return (
    <TooltipProvider>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full min-w-[640px]"
          role="group"
          aria-label={t('detail.latency.chart', { range: t(`uptime.range.${range}`) })}
        >
          <Grid geometry={geometry} range={range} />
          {bars.map((bar) => (
            <RangeBar key={bar.index} bar={bar} half={halfWidth} />
          ))}
          {active && (
            <Tooltip key={active.index} open>
              <TooltipTrigger asChild>
                <rect
                  x={active.x - halfWidth - 2}
                  y={active.p95Y - 4}
                  width={halfWidth * 2 + 4}
                  height={active.p50Y - active.p95Y + 8}
                  fill="none"
                  className="stroke-foreground"
                />
              </TooltipTrigger>
              <TooltipContent className="pointer-events-none max-w-64 font-mono">
                {periodText(series, active, range)}
              </TooltipContent>
            </Tooltip>
          )}
          {read && (
            <rect
              x={left}
              y={top}
              width={width - left}
              height={bottom - top}
              role="slider"
              tabIndex={0}
              aria-label={t('detail.latency.reader')}
              aria-valuemin={1}
              aria-valuemax={bars.length}
              aria-valuenow={bars.indexOf(read) + 1}
              aria-valuetext={periodText(series, read, range)}
              fill="transparent"
              strokeWidth="2"
              className="stroke-transparent outline-none focus-visible:stroke-ring"
              {...handlers}
            />
          )}
        </svg>
      </div>
    </TooltipProvider>
  );
}

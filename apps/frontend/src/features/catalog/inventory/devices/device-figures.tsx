/** How a reading of one device is drawn: a figure nobody reported is absent, never a zero. */
import { cn } from '@homora/ui/lib/utils';
import type { DeviceUsage, NetworkDevice } from '@homora/contracts';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { StatusLight } from '@/components/status-light';
import { formatMbps } from '@/lib/data-units';
import { formatNumber, t } from '@/i18n';
import { signalText, stateName } from './device-text';

const LIGHT = {
  online: 'available',
  offline: 'unavailable',
  stale: 'unknown',
  unknown: 'unknown',
} as const;

export function DeviceState({
  state,
  className,
}: {
  state: NetworkDevice['state'];
  className?: string;
}) {
  return (
    <StatusLight
      state={LIGHT[state]}
      label={stateName(state)}
      className={cn('gap-1.5', className)}
    />
  );
}

/** The dash is seen; the words are heard. */
export function Absent({ label }: { label?: string }) {
  return (
    <span className="text-muted-foreground">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{label ?? t('netdev.notReported')}</span>
    </span>
  );
}

/** Bars out of four, from dBm where the source states it, else from its percentage. */
const bars = (dbm: number | null, percent: number | null) => {
  if (dbm === null) return Math.ceil((percent ?? 0) / 25);
  return [-80, WEAK_SIGNAL_DBM, -65, -55].filter((floor) => dbm > floor).length;
};

export function SignalBars({ connection }: { connection: NetworkDevice['connection'] }) {
  if (connection?.linkType === 'wired')
    return <span className="text-xs text-muted-foreground">{t('netdev.cable')}</span>;
  const dbm = connection?.signalDbm ?? null;
  const percent = connection?.signalPercent ?? null;
  if (!connection || (dbm === null && percent === null)) return <Absent />;
  const weak = dbm !== null && dbm <= WEAK_SIGNAL_DBM;
  const lit = bars(dbm, percent);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="inline-flex h-3 items-end gap-0.5">
        {['h-1', 'h-1.5', 'h-2.5', 'h-3'].map((height, index) => (
          <span
            key={height}
            className={cn(
              'w-[3px] rounded-[1px]',
              height,
              index < lit ? (weak ? 'bg-warning' : 'bg-success') : 'bg-border',
            )}
          />
        ))}
      </span>
      <span className="font-mono text-xs tabular-nums">{signalText(connection)}</span>
      {weak ? <span className="sr-only">{t('netdev.weak')}</span> : null}
    </span>
  );
}

const mbps = (bitsPerSecond: number) =>
  formatNumber(bitsPerSecond / 1_000_000, { maximumFractionDigits: 2 });

export function DeviceRate({ usage }: { usage: DeviceUsage | null }) {
  const rate = usage?.rate;
  if (!rate) return <Absent label={t('netdev.notMeasured')} />;
  return (
    <span className="flex flex-col font-mono text-xs tabular-nums">
      <span>
        <span aria-hidden="true">↓ </span>
        <span className="sr-only">{t('netdev.download')}: </span>
        {mbps(rate.downloadBps)}
      </span>
      <span className="text-muted-foreground">
        <span aria-hidden="true">↑ </span>
        <span className="sr-only">{t('netdev.upload')}: </span>
        {mbps(rate.uploadBps)}
      </span>
    </span>
  );
}

/** Unbroken stretches of the measured points: a gap breaks the line, it is not a zero. */
function runs(values: readonly (number | null)[], x: number, y: (value: number) => number) {
  const found: string[][] = [];
  let open: string[] | null = null;
  for (const [index, value] of values.entries()) {
    if (value === null) open = null;
    else {
      if (!open) found.push((open = []));
      open.push(`${index * x},${y(value)}`);
    }
  }
  return found;
}

export function Sparkline({ usage, className }: { usage: DeviceUsage | null; className?: string }) {
  const values = usage?.hour ?? [];
  const measured = values.filter((value) => value !== null);
  if (measured.length === 0) return <Absent label={t('netdev.notMeasured')} />;
  const peak = Math.max(...measured);
  const y = (value: number) => 20 - (peak === 0 ? 0 : (value / peak) * 18);
  const x = 72 / (values.length - 1);
  return (
    <svg
      role="img"
      aria-label={t('netdev.hourLabel', { peak: formatMbps(peak), count: measured.length })}
      viewBox="0 0 72 22"
      preserveAspectRatio="none"
      className={cn('h-[22px] w-[72px] overflow-visible text-accent-text', className)}
    >
      {runs(values, x, y).map((run) => (
        <polyline
          key={run[0]}
          // A single point is drawn as a dot, by repeating it under a round cap.
          points={run.length === 1 ? `${run[0]} ${run[0]}` : run.join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth={run.length === 1 ? 3 : 1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

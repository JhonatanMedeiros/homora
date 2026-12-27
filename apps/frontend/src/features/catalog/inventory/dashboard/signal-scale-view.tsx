/** The ruler itself: stacks of drawings over the three zones of the scale. */
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { FAIR_SIGNAL_DBM } from '../wifi/index';
import { SignalMark } from './signal-mark';
import { SIGNAL_COLUMNS, SIGNAL_SCALE, signalColumn, type Heard } from './signal-scale';

/** How many a column draws before it only counts the rest. */
const STACKED = 3;

const ZONES = [
  ['weak', WEAK_SIGNAL_DBM - SIGNAL_SCALE.from, 'bg-warning'],
  ['fair', FAIR_SIGNAL_DBM - WEAK_SIGNAL_DBM, 'bg-muted-foreground'],
  ['good', SIGNAL_SCALE.to - FAIR_SIGNAL_DBM, 'bg-success'],
] as const;

export function SignalScaleView({ clients }: { clients: readonly Heard[] }) {
  const columns = Array.from({ length: SIGNAL_COLUMNS }, (_, index) => ({
    from: SIGNAL_SCALE.from + index * SIGNAL_SCALE.step,
    found: clients.filter((client) => signalColumn(client.signalDbm) === index),
  }));
  const { from, to } = SIGNAL_SCALE;
  const ticks = Array.from({ length: (to - from) / 10 + 1 }, (_, index) => from + index * 10);
  return (
    <div
      role="group"
      aria-label={t('netdash.signal.scale', { from, to })}
      className="flex min-w-0 flex-col gap-1"
    >
      <div className="grid grid-cols-12 items-end">
        {columns.map((column) => (
          <div key={column.from} className="flex flex-col items-center gap-0.5">
            {column.found.length > STACKED ? (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                +{column.found.length - STACKED}
              </span>
            ) : null}
            {column.found.slice(0, STACKED).map((client) => (
              <SignalMark key={client.id} client={client} />
            ))}
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-0.5">
        {ZONES.map(([zone, span, color]) => (
          <span key={zone} className={cn('h-1.5 rounded-full', color)} style={{ flex: span }} />
        ))}
      </div>
      <div aria-hidden="true" className="flex justify-between font-mono text-xs tabular-nums">
        {ticks.map((tick) => (
          <span key={tick} className="text-muted-foreground">
            {tick}
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-0.5 text-xs">
        {ZONES.map(([zone, span]) => (
          <span key={zone} className="min-w-0 truncate" style={{ flex: span }}>
            {t(`netdash.signal.${zone}`)}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Received above the axis and sent below it, on one scale, one bar for each step. A step nobody
 * measured is a shaded column: unknown, not zero.
 */
import { Disclosure } from '@homora/ui/disclosure';
import { cn } from '@homora/ui/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { formatMbps } from '@/lib/data-units';
import { t } from '@/i18n';
import type { Bar } from './traffic-series';

const SLOT = 10;
const MID = 62;
const HEIGHT = 92;
/** Past this many bars the space between them would take most of each one. */
const SPACED = 150;

type Props = {
  bars: readonly Bar[];
  formatAt: (at: number) => string;
  /** Names the plot for assistive technology. */
  label: string;
  /** Names the disclosure that holds the same values as a table. */
  tableLabel: string;
  className?: string;
};

export function TrafficBars({ bars, formatAt, label, tableLabel, className }: Props) {
  const max = Math.max(1, ...bars.flatMap((bar) => [bar.down ?? 0, bar.up ?? 0]));
  const missing = bars.some((bar) => bar.down === null || bar.up === null);
  const tall = (value: number, room: number) => (value > 0 ? Math.max(1, (value / max) * room) : 0);
  const [inset, width] = bars.length > SPACED ? [0, SLOT] : [1, SLOT - 3];
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ul
        aria-hidden="true"
        className="m-0 flex list-none flex-wrap justify-end gap-x-4 gap-y-1 p-0 text-xs text-muted-foreground"
      >
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-accent-text" />
          {t('nettraffic.received')}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-info" />
          {t('nettraffic.sent')}
        </li>
      </ul>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${Math.max(1, bars.length) * SLOT} ${HEIGHT}`}
        preserveAspectRatio="none"
        className={cn('h-32 w-full', className)}
      >
        {bars.map((bar, index) => {
          const x = index * SLOT;
          const measured = bar.down !== null && bar.up !== null;
          return (
            <g key={bar.at}>
              <title>
                {measured
                  ? t('netdash.minute', {
                      time: formatAt(bar.at),
                      down: formatMbps(bar.down!),
                      up: formatMbps(bar.up!),
                    })
                  : t('netdash.minuteMissing', { time: formatAt(bar.at) })}
              </title>
              {/* The whole column answers the pointer, and shows where nothing was measured. */}
              <rect
                x={x}
                width={SLOT}
                height={HEIGHT}
                className={bar.down === null ? 'fill-muted' : 'fill-transparent'}
              />
              {measured ? (
                <>
                  <rect
                    x={x + inset}
                    width={width}
                    y={MID - tall(bar.down!, MID - 2)}
                    height={tall(bar.down!, MID - 2)}
                    className="fill-accent-text"
                  />
                  <rect
                    x={x + inset}
                    width={width}
                    y={MID + 2}
                    height={tall(bar.up!, HEIGHT - MID - 2)}
                    className="fill-info"
                  />
                </>
              ) : null}
            </g>
          );
        })}
      </svg>
      {bars.length > 0 ? (
        <div className="flex flex-wrap justify-between gap-x-2 font-mono text-xs text-muted-foreground">
          <span>{formatAt(bars[0]!.at)}</span>
          {missing ? <span className="text-center">{t('netdash.shaded')}</span> : null}
          <span>{formatAt(bars.at(-1)!.at)}</span>
        </div>
      ) : null}
      <Disclosure label={tableLabel}>
        <div className="max-h-64 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('netdash.time')}</TableHead>
                <TableHead>{t('netdev.download')}</TableHead>
                <TableHead>{t('netdev.upload')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bars.map((bar) => (
                <TableRow key={bar.at}>
                  <TableCell>{formatAt(bar.at)}</TableCell>
                  <TableCell>
                    {bar.down === null ? t('netdev.notMeasured') : formatMbps(bar.down)}
                  </TableCell>
                  <TableCell>
                    {bar.up === null ? t('netdev.notMeasured') : formatMbps(bar.up)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Disclosure>
    </div>
  );
}

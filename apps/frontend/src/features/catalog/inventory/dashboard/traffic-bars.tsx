/**
 * Received above the axis and sent below it, on one scale, one bar for each minute. A minute nobody
 * measured is a shaded column: unknown, not zero.
 */
import { Disclosure } from '@homora/ui/disclosure';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { formatMbps } from '@/lib/data-units';
import { formatTime, t } from '@/i18n';

export type Minute = { at: number; down: number | null; up: number | null };

const SLOT = 10;
const MID = 62;
const HEIGHT = 92;

export function TrafficBars({ minutes }: { minutes: readonly Minute[] }) {
  const downs = minutes.flatMap((minute) => (minute.down === null ? [] : [minute.down]));
  const ups = minutes.flatMap((minute) => (minute.up === null ? [] : [minute.up]));
  const max = Math.max(1, ...downs, ...ups);
  const missing = minutes.length - downs.length;
  const tall = (value: number, room: number) => (value > 0 ? Math.max(1, (value / max) * room) : 0);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <svg
        role="img"
        aria-label={t('netdash.chartLabel', {
          down: formatMbps(Math.max(0, ...downs)),
          up: formatMbps(Math.max(0, ...ups)),
          count: missing,
        })}
        viewBox={`0 0 ${minutes.length * SLOT} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-32 w-full"
      >
        {minutes.map((minute, index) => {
          const x = index * SLOT;
          return (
            <g key={minute.at}>
              <title>
                {minute.down === null || minute.up === null
                  ? t('netdash.minuteMissing', { time: formatTime(minute.at) })
                  : t('netdash.minute', {
                      time: formatTime(minute.at),
                      down: formatMbps(minute.down),
                      up: formatMbps(minute.up),
                    })}
              </title>
              {/* The whole column answers the pointer, and shows where nothing was measured. */}
              <rect
                x={x}
                width={SLOT}
                height={HEIGHT}
                className={minute.down === null ? 'fill-muted' : 'fill-transparent'}
              />
              {minute.down === null || minute.up === null ? null : (
                <>
                  <rect
                    x={x + 1}
                    width={SLOT - 3}
                    y={MID - tall(minute.down, MID - 2)}
                    height={tall(minute.down, MID - 2)}
                    className="fill-accent-text"
                  />
                  <rect
                    x={x + 1}
                    width={SLOT - 3}
                    y={MID + 2}
                    height={tall(minute.up, HEIGHT - MID - 2)}
                    className="fill-info"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between gap-2 font-mono text-xs text-muted-foreground">
        <span>{formatTime(minutes[0]!.at)}</span>
        {missing > 0 ? <span className="text-center">{t('netdash.shaded')}</span> : null}
        <span>{formatTime(minutes.at(-1)!.at)}</span>
      </div>
      <Disclosure label={t('netdash.table')}>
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
              {minutes.map((minute) => (
                <TableRow key={minute.at}>
                  <TableCell>{formatTime(minute.at)}</TableCell>
                  <TableCell>
                    {minute.down === null ? t('netdev.notMeasured') : formatMbps(minute.down)}
                  </TableCell>
                  <TableCell>
                    {minute.up === null ? t('netdev.notMeasured') : formatMbps(minute.up)}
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

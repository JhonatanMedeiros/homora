/**
 * How many entries fall in each stretch of the period. A stretch without readings is shaded, so
 * that an empty bar there is not read as a quiet time.
 */
import type { NetworkEvents } from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { formatNumber, formatShortDateTime, t } from '@/i18n';
import { timeOf } from './entry-time';

const BARS = 48;

function buckets({ entries, from, to }: NetworkEvents) {
  const width = (to - from) / BARS;
  const oldest = entries.length > 0 ? Math.min(...entries.map((entry) => timeOf(entry))) : from;
  return Array.from({ length: BARS }, (_, index) => {
    const start = from + index * width;
    const end = start + width;
    const inside = entries.filter(
      (entry) =>
        entry.type !== 'gap' &&
        timeOf(entry) >= start &&
        (timeOf(entry) < end || index === BARS - 1),
    );
    return {
      start,
      end,
      count: inside.length,
      failing: inside.some((entry) => entry.type === 'incident'),
      unread: entries.some(
        (entry) => entry.type === 'gap' && entry.at < end && (entry.until ?? to) > start,
      ),
      // With a shortened list, what is older than it was not counted at all.
      oldest,
    };
  });
}

/** `filtered` says the bars count only what the list below shows. */
export function Density({ data, filtered }: { data: NetworkEvents; filtered: boolean }) {
  const bars = buckets(data);
  const max = Math.max(1, ...bars.map((bar) => bar.count));
  const total = bars.reduce((sum, bar) => sum + bar.count, 0);
  const minutes = (data.to - data.from) / BARS / 60_000;
  const step =
    minutes < 60
      ? t('netevents.density.minutes', { count: Math.round(minutes) })
      : t('netevents.density.hours', {
          count: formatNumber(minutes / 60, { maximumFractionDigits: 1 }),
        });
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('netevents.density')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div
          role="img"
          aria-label={[
            t('netevents.density.label', {
              count: total,
              gaps: data.entries.filter((entry) => entry.type === 'gap').length,
            }),
            filtered ? t('netevents.density.filtered') : '',
          ]
            .filter(Boolean)
            .join(' ')}
          className="flex h-10 items-end gap-px"
        >
          {bars.map((bar) => {
            const uncounted = data.truncated && bar.end <= bar.oldest;
            return (
              <span
                key={bar.start}
                title={t('netevents.density.bar', {
                  time: formatShortDateTime(bar.start),
                  count: bar.count,
                })}
                className={cn(
                  'flex h-full min-w-0 flex-1 items-end rounded-[2px]',
                  (bar.unread || uncounted) && 'bg-warning/20',
                )}
              >
                {bar.count > 0 ? (
                  <span
                    className={cn(
                      'w-full rounded-[2px]',
                      bar.failing ? 'bg-destructive' : 'bg-muted-foreground/60',
                    )}
                    style={{ height: `${Math.max(12, (bar.count / max) * 100)}%` }}
                  />
                ) : (
                  <span className="h-px w-full bg-border" />
                )}
              </span>
            );
          })}
        </div>
        <div className="flex justify-between gap-2 font-mono text-xs text-muted-foreground">
          <span>{formatShortDateTime(data.from)}</span>
          <span>{formatShortDateTime(data.to)}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {[
            t('netevents.density.each', { step }),
            t('netevents.density.legend'),
            filtered ? t('netevents.density.filtered') : '',
            data.truncated ? t('netevents.density.truncated') : '',
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
      </CardContent>
    </Card>
  );
}

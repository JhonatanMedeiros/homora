/**
 * How many entries fall in each stretch of the period. A stretch without readings is shaded, so
 * that an empty bar there is not read as a quiet time. Under a filter of incidents, only they are
 * counted and the shading is the time Homora could not measure.
 */
import type { NetworkEventEntry, NetworkEvents } from '@homora/contracts';
import { isIncidentCategory, type NetworkEventCategory } from '@homora/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { formatNumber, formatShortDateTime, t } from '@/i18n';
import { timeOf } from './entry-time';

const BARS = 48;

/** When an entry says something could not be known; null for the others. */
function unknownSpan(entry: NetworkEventEntry, incidentsOnly: boolean, to: number) {
  if (entry.type !== (incidentsOnly ? 'measurement' : 'gap')) return null;
  return { from: entry.at, until: entry.until ?? to };
}

function buckets({ entries, from, to }: NetworkEvents, incidentsOnly: boolean) {
  const width = (to - from) / BARS;
  const oldest = entries.length > 0 ? Math.min(...entries.map((entry) => timeOf(entry))) : from;
  return Array.from({ length: BARS }, (_, index) => {
    const start = from + index * width;
    const end = start + width;
    const inside = entries.filter(
      (entry) =>
        (incidentsOnly ? entry.type === 'incident' : entry.type !== 'gap') &&
        timeOf(entry) >= start &&
        (timeOf(entry) < end || index === BARS - 1),
    );
    return {
      start,
      end,
      count: inside.length,
      failing: inside.some((entry) => entry.type === 'incident'),
      unread: entries.some((entry) => {
        const span = unknownSpan(entry, incidentsOnly, to);
        return span !== null && span.from < end && span.until > start;
      }),
      // With a shortened list, what is older than it was not counted at all.
      oldest,
    };
  });
}

function legendText(category: NetworkEventCategory | undefined) {
  if (category === 'internet') return t('netevents.density.legend.internet');
  return t(
    category === 'incidents' ? 'netevents.density.legend.incidents' : 'netevents.density.legend',
  );
}

/** `filtered` says the bars count only what the list below shows. */
export function Density({
  data,
  category,
  filtered,
}: {
  data: NetworkEvents;
  category?: NetworkEventCategory;
  filtered: boolean;
}) {
  const incidentsOnly = isIncidentCategory(category);
  const bars = buckets(data, incidentsOnly);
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
            t(incidentsOnly ? 'netevents.density.labelIncidents' : 'netevents.density.label', {
              count: total,
              gaps: data.entries.filter((entry) => unknownSpan(entry, incidentsOnly, data.to))
                .length,
            }),
            incidentsOnly ? legendText(category) : '',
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
            legendText(category),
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

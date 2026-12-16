import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { AnimatedNumber } from '@/components/animated-number';
import { STATUS_FILTERS, type StatusFilter } from '@/features/workspace/filters/index';
import { t } from '@/i18n';

const FILTER_DOT: Record<StatusFilter, string> = {
  all: 'bg-primary',
  down: 'bg-destructive',
  degraded: 'bg-warning',
  maintenance: 'bg-info',
  ok: 'bg-success',
  unmeasured: 'bg-muted-foreground',
};

const BAR_STATES: Exclude<StatusFilter, 'all'>[] = [
  'ok',
  'degraded',
  'maintenance',
  'down',
  'unmeasured',
];

/** One calm architectural strip per state: how many are in each state, and one click to filter. */
export function StateStrip({
  counts,
  onSelect,
}: {
  counts: Record<StatusFilter, number>;
  onSelect: (filter: StatusFilter) => void;
}) {
  const total = counts.all;
  return (
    <div data-homora="state-strip" className="overflow-hidden rounded-lg border bg-card">
      <ul
        aria-label={t('homeview.states')}
        className="m-0 grid list-none grid-cols-2 divide-y divide-border/60 p-0 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0"
      >
        {STATUS_FILTERS.map((filter) => {
          const count = counts[filter];
          const muted = filter !== 'all' && count === 0;
          return (
            <li key={filter} className="flex">
              <Button
                variant="ghost"
                type="button"
                onClick={() => onSelect(filter)}
                aria-label={t('homeview.states.show', {
                  state: t(`filter.status.${filter}`),
                  count,
                })}
                className="h-auto p-0 whitespace-normal font-normal flex min-h-14 w-full flex-col justify-center gap-0.5 px-3.5 py-2.5 text-left outline-none transition-colors hover:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      FILTER_DOT[filter],
                      muted && 'opacity-35',
                    )}
                  />
                  <span className="truncate leading-tight">{t(`filter.status.${filter}`)}</span>
                </span>
                <span
                  className={cn(
                    'font-mono text-xl leading-tight font-semibold tabular-nums',
                    muted && 'text-muted-foreground',
                    filter === 'down' && count > 0 && 'text-destructive',
                    filter === 'degraded' && count > 0 && 'text-warning',
                  )}
                >
                  <AnimatedNumber value={count} />
                </span>
              </Button>
            </li>
          );
        })}
      </ul>
      {total > 0 && (
        <div aria-hidden="true" className="flex h-1 w-full bg-muted">
          {BAR_STATES.map((state) => {
            const count = counts[state];
            if (count <= 0) return null;
            return (
              <span
                key={state}
                className={cn('motion-bar-fill h-full', FILTER_DOT[state])}
                style={{ width: `${(count / total) * 100}%` }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

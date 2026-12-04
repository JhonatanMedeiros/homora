import { cn } from '@homora/ui/lib/utils';
import { STATUS_FILTERS, type StatusFilter } from '@/features/workspace/status-filter-model';
import { t } from '@/i18n';

export const FILTER_DOT: Record<Exclude<StatusFilter, 'all'>, string> = {
  down: 'bg-destructive',
  degraded: 'bg-warning',
  maintenance: 'bg-info',
  ok: 'bg-success',
  unmeasured: 'bg-muted-foreground',
};

export const RING: Record<Exclude<StatusFilter, 'all'>, string> = {
  down: 'text-destructive',
  degraded: 'text-warning',
  maintenance: 'text-info',
  ok: 'text-success',
  unmeasured: 'text-muted-foreground',
};

/** The share of all services in one state; decoration beside the number that says it. */
export function Ring({ share, className }: { share: number; className: string }) {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="size-8 shrink-0 -rotate-90">
      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="stroke-muted" />
      {share > 0 && (
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          strokeWidth="4"
          stroke="currentColor"
          pathLength="100"
          strokeDasharray={`${share * 100} 100`}
          className={className}
        />
      )}
    </svg>
  );
}

/** One button per state: how many are in it, and the way to see them. */
export function StateStrip({
  counts,
  onSelect,
}: {
  counts: Record<StatusFilter, number>;
  onSelect: (filter: StatusFilter) => void;
}) {
  return (
    <ul
      aria-label={t('homeview.states')}
      data-homora="state-strip"
      className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2 p-0"
    >
      {STATUS_FILTERS.filter((filter) => filter !== 'all').map((filter) => (
        <li key={filter} className="flex">
          <button
            type="button"
            onClick={() => onSelect(filter)}
            aria-label={t('homeview.states.show', {
              state: t(`filter.status.${filter}`),
              count: counts[filter],
            })}
            className="flex min-h-14 w-full items-center gap-3 rounded-lg border bg-card px-3 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Ring
              share={counts.all > 0 ? counts[filter] / counts.all : 0}
              className={RING[filter]}
            />
            <span className="flex min-w-0 flex-col">
              <span className="font-mono text-lg leading-tight font-medium tabular-nums">
                {counts[filter]}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn('size-1.5 shrink-0 rounded-full', FILTER_DOT[filter])}
                />
                <span className="leading-tight">{t(`filter.status.${filter}`)}</span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

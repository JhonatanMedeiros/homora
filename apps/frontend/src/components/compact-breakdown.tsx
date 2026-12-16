import { useState } from 'react';
import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { getLocale } from '@/i18n';

export type BreakdownItem = {
  id: string;
  label: string;
  value: number;
  displayValue: string;
  to?: string;
  tone?: 'primary' | 'info' | 'success' | 'warning' | 'destructive' | 'muted';
};

const PALETTE = [
  'bg-primary',
  'bg-info',
  'bg-success',
  'bg-warning',
  'bg-link-violet',
  'bg-link-teal',
  'bg-muted-foreground/60',
] as const;

const TONE_CLASS: Record<NonNullable<BreakdownItem['tone']>, string> = {
  primary: 'bg-primary',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
  muted: 'bg-muted-foreground/60',
};

function swatchClass(item: BreakdownItem, index: number) {
  return item.tone ? TONE_CLASS[item.tone] : PALETTE[index % PALETTE.length]!;
}

function formatShare(ratio: number) {
  return new Intl.NumberFormat(getLocale(), {
    style: 'percent',
    maximumFractionDigits: ratio < 0.1 ? 1 : 0,
  }).format(ratio);
}

/**
 * Total split into its parts in one compact card: a proportional segmented bar linked by hover
 * and focus to ranked rows below.
 */
export function CompactBreakdown({
  title,
  totalLabel,
  items,
  maxRows = 6,
  className,
}: {
  title: string;
  totalLabel?: string;
  items: BreakdownItem[];
  maxRows?: number;
  className?: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const positive = items.filter((item) => item.value > 0);
  const total = positive.reduce((sum, item) => sum + item.value, 0);
  if (positive.length < 2 || total <= 0) return null;

  const ranked = [...positive].sort((a, b) => b.value - a.value).slice(0, maxRows);

  return (
    <section
      aria-label={title}
      data-homora="compact-breakdown"
      className={cn('flex flex-col gap-2.5 rounded-lg border bg-muted/20 p-3', className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {title}
        </span>
        {totalLabel && (
          <span className="font-mono text-xs font-medium text-foreground tabular-nums">
            {totalLabel}
          </span>
        )}
      </div>
      <div
        role="img"
        aria-label={`${title}: ${ranked
          .map((item) => `${item.label} ${formatShare(item.value / total)}`)
          .join(', ')}`}
        className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
      >
        {ranked.map((item, index) => {
          const share = (item.value / total) * 100;
          const dimmed = activeId !== null && activeId !== item.id;
          return (
            <span
              key={item.id}
              data-breakdown-segment={item.id}
              onMouseEnter={() => setActiveId(item.id)}
              onMouseLeave={() => setActiveId(null)}
              className={cn(
                'h-full transition-opacity',
                swatchClass(item, index),
                dimmed && 'opacity-30',
              )}
              style={{ width: `${Math.max(share, 2)}%` }}
            />
          );
        })}
      </div>
      <ul className="m-0 flex list-none flex-col divide-y divide-border/50 p-0 text-xs">
        {ranked.map((item, index) => {
          const ratio = item.value / total;
          const highlighted = activeId === item.id;
          return (
            <li
              key={item.id}
              data-breakdown-row={item.id}
              data-highlighted={highlighted ? 'true' : undefined}
              onMouseEnter={() => setActiveId(item.id)}
              onMouseLeave={() => setActiveId(null)}
              onFocus={() => setActiveId(item.id)}
              onBlur={() => setActiveId(null)}
              className={cn(
                'flex items-center justify-between gap-3 rounded-sm px-1.5 py-1.5 transition-colors',
                highlighted && 'bg-accent/70',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn('size-2 shrink-0 rounded-xs', swatchClass(item, index))}
                />
                {item.to ? (
                  <Link
                    to={item.to}
                    className="truncate font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className="truncate font-medium text-foreground">{item.label}</span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-2 font-mono tabular-nums">
                <span className="text-foreground">{item.displayValue}</span>
                <span className="w-10 text-right text-muted-foreground">{formatShare(ratio)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

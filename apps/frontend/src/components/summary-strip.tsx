import type { ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { AnimatedNumber } from './animated-number';

export type SummaryTone = 'default' | 'accent' | 'success' | 'warning' | 'destructive' | 'muted';

export type SummaryItem = {
  label: string;
  value: ReactNode;
  tone?: SummaryTone;
};

const TONE: Record<SummaryTone, string> = {
  default: 'text-foreground',
  accent: 'text-accent-text',
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
  muted: 'text-muted-foreground',
};

/**
 * Compact one-line summary ledger for management screens: figures in tabular mono beside plain
 * labels, replacing bulky multi-card KPI rows.
 */
export function SummaryStrip({
  items,
  trailing,
  className,
}: {
  items: SummaryItem[];
  trailing?: ReactNode;
  className?: string;
}) {
  return (
    <dl
      className={cn(
        'flex flex-wrap items-center gap-x-6 gap-y-1.5 rounded-lg border bg-card/60 px-4 py-2.5',
        className,
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline gap-2">
          <dd
            className={cn(
              'font-mono text-base font-semibold tabular-nums',
              TONE[item.tone ?? 'default'],
            )}
          >
            {typeof item.value === 'number' ? <AnimatedNumber value={item.value} /> : item.value}
          </dd>
          <dt className="text-sm text-muted-foreground">{item.label}</dt>
        </div>
      ))}
      {trailing ? <div className="flex items-center gap-2 sm:ml-auto">{trailing}</div> : null}
    </dl>
  );
}

/** One figure of a screen: its name, the value and where it came from. */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';

const DOTS = {
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
  unknown: 'ring-[1.5px] ring-muted-foreground ring-inset',
};

export function StatCard({
  label,
  dot,
  value,
  to,
  children,
}: {
  label: string;
  /** Repeats what the value says in words; never the only way to tell. */
  dot?: keyof typeof DOTS;
  value: ReactNode;
  /** Where the figure is explained; the whole card leads there. */
  to: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-3 hover:border-primary/60">
      <h2 className="m-0 flex items-center gap-2 text-xs font-normal text-muted-foreground">
        {dot ? (
          <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', DOTS[dot])} />
        ) : null}
        <Link
          to={to}
          className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {label}
        </Link>
      </h2>
      <p className="m-0 font-mono text-xl font-semibold break-words tabular-nums">{value}</p>
      <p className="m-0 text-xs break-words text-muted-foreground">{children}</p>
    </div>
  );
}

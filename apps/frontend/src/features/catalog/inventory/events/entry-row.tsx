import type { ReactNode } from 'react';
import { Badge } from '@homora/ui/badge';
import { cn } from '@homora/ui/lib/utils';
import { formatTime } from '@/i18n';

/** The dot on the rail repeats what the badge says in words. */
const DOTS = {
  down: 'bg-destructive',
  up: 'bg-success',
  moved: 'bg-info',
  unknown: 'bg-warning',
  quiet: 'bg-muted-foreground',
};
export type Tone = keyof typeof DOTS;

/**
 * One moment of the timeline: when, what kind, what happened and where it comes from. The first
 * entry of an hour carries the hour's heading.
 */
export function EntryRow({
  at,
  hour,
  tone,
  badge,
  variant = 'secondary',
  title,
  details,
  origin,
  art,
  children,
}: {
  at: number;
  hour?: string;
  tone: Tone;
  badge: string;
  variant?: 'secondary' | 'outline' | 'destructive';
  title: ReactNode;
  details: (string | null)[];
  origin: string;
  /** What the entry is about, drawn beside its title. */
  art?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="grid min-w-0 grid-cols-[0.75rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[4.5rem_0.75rem_minmax(0,1fr)]">
      {hour ? (
        <h3 className="col-span-full m-0 pt-2 pb-2 font-mono text-xs font-medium text-muted-foreground">
          {hour}
        </h3>
      ) : null}
      <time
        className="col-start-2 pb-1 font-mono text-xs text-muted-foreground sm:col-start-1 sm:pt-3 sm:pb-0 sm:text-right"
        dateTime={new Date(at).toISOString()}
      >
        {formatTime(at)}
      </time>
      <span
        aria-hidden="true"
        className="relative col-start-1 row-span-2 before:absolute before:inset-y-0 before:left-1/2 before:w-px before:bg-border sm:col-start-2 sm:row-span-1"
      >
        <span
          className={cn(
            'absolute top-3.5 left-1/2 size-2 -translate-x-1/2 rounded-full',
            DOTS[tone],
          )}
        />
      </span>
      <div className="col-start-2 mb-2 min-w-0 sm:col-start-3">
        <div
          className={cn(
            'flex min-w-0 flex-col gap-1 rounded-xl border bg-card p-3 text-sm',
            variant === 'destructive' && 'border-l-[3px] border-l-destructive',
            tone === 'unknown' && 'border-dashed bg-transparent',
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            {art}
            {/* The basis sends the badge to its own line before it squeezes the title. */}
            <p className="min-w-0 flex-1 basis-48 font-medium break-words">{title}</p>
            <Badge variant={variant}>{badge}</Badge>
          </div>
          {details
            .filter((line) => line !== null)
            .map((line) => (
              <p key={line} className="break-words text-muted-foreground">
                {line}
              </p>
            ))}
          <p className="text-xs break-words text-muted-foreground">{origin}</p>
          {children}
        </div>
      </div>
    </li>
  );
}

import type { ReactNode } from 'react';
import { Badge } from '@homora/ui/badge';
import { formatShortDateTime } from '@/i18n';

/** One moment of the timeline: when, what kind, what happened and where it comes from. */
export function EntryRow({
  at,
  badge,
  variant = 'secondary',
  title,
  details,
  origin,
  children,
}: {
  at: number;
  badge: string;
  variant?: 'secondary' | 'outline' | 'destructive';
  title: ReactNode;
  details: (string | null)[];
  origin: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-col gap-1 border-b py-3 first:pt-0 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <time
          className="font-mono text-sm text-muted-foreground"
          dateTime={new Date(at).toISOString()}
        >
          {formatShortDateTime(at)}
        </time>
        <Badge variant={variant}>{badge}</Badge>
      </div>
      <p className="font-medium break-words">{title}</p>
      {details
        .filter((line) => line !== null)
        .map((line) => (
          <p key={line} className="text-sm break-words text-muted-foreground">
            {line}
          </p>
        ))}
      <p className="text-xs break-words text-muted-foreground">{origin}</p>
      {children}
    </li>
  );
}

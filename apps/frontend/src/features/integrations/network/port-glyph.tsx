import { cn } from '@homora/ui/lib/utils';
import type { RouterPortState } from '@homora/shared';

/** A socket whose shape says the state, so that it reads without its color. */
export function PortGlyph({ state }: { state: RouterPortState }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn('size-9 shrink-0', state === 'link' ? 'text-success' : 'text-muted-foreground')}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {/* The socket, with the notch for the latch of the plug. */}
      <path d="M4 5h24v18h-7v4H11v-4H4z" strokeDasharray={state === 'unread' ? '3 4' : undefined} />
      {state === 'link' ? <path d="M9 10h14v8H9z" fill="currentColor" /> : null}
      {state === 'disabled' ? <path d="M9 10l14 10M23 10L9 20" /> : null}
      {state === 'unread' ? <path d="M13 12a3 3 0 1 1 3 3v2M16 21v.01" /> : null}
    </svg>
  );
}

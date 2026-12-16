import { getLocale } from '@/i18n';
import type { ActivityEvent } from './activity-model';

const BURST_WINDOW_MS = 10 * 60_000;
const MIN_BURST_SIZE = 3;

export const formatEventTime = (value: number) =>
  new Intl.DateTimeFormat(getLocale(), { timeStyle: 'short' }).format(new Date(value));

export function nodeDotClass(outcome: ActivityEvent['outcome']) {
  return outcome === 'success'
    ? 'bg-success'
    : outcome === 'failure'
      ? 'bg-destructive'
      : 'bg-muted-foreground';
}

export type TrailEntry =
  | { type: 'single'; event: ActivityEvent }
  | { type: 'burst'; key: string; events: ActivityEvent[] };

function sameBucket(a: ActivityEvent, b: ActivityEvent) {
  return (
    a.kind === b.kind &&
    a.action === b.action &&
    a.outcome === b.outcome &&
    a.actor.type === b.actor.type &&
    a.actor.name === b.actor.name &&
    Math.abs(a.createdAt - b.createdAt) <= BURST_WINDOW_MS
  );
}

/** Folds runs of 3+ consecutive identical events within 10 minutes into a collapsible burst. */
export function foldBursts(events: ActivityEvent[]): TrailEntry[] {
  const entries: TrailEntry[] = [];
  let index = 0;
  while (index < events.length) {
    const first = events[index]!;
    let end = index + 1;
    while (end < events.length && sameBucket(events[end - 1]!, events[end]!)) end++;
    if (end - index >= MIN_BURST_SIZE) {
      const slice = events.slice(index, end);
      entries.push({ type: 'burst', key: `burst-${first.id}-${slice.length}`, events: slice });
    } else {
      for (let cursor = index; cursor < end; cursor++) {
        entries.push({ type: 'single', event: events[cursor]! });
      }
    }
    index = end;
  }
  return entries;
}

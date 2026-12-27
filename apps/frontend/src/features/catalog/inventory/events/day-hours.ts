/** The last 24 hours of the timeline, hour by hour: what happened and how much of it was read. */
import type { NetworkEventEntry, NetworkEvents } from '@homora/contracts';
import { dates, formatHours, type HourLabel } from '@/i18n';
import { timeOf } from './entry-time';

const HOUR = 3_600_000;
const HOURS = 24;

export type Mark = 'joined' | 'left' | 'moved' | 'failed' | 'unmeasured';

export type DayHour = HourLabel & {
  start: number;
  marks: { id: string; mark: Mark }[];
  /** `unloaded` is older than a shortened list, so nothing is known to be quiet about it. */
  read: 'all' | 'partial' | 'none' | 'unloaded';
};

/** A gap says something about time, not something that happened in it. */
function markOf(entry: NetworkEventEntry): Mark | null {
  if (entry.type === 'gap') return null;
  if (entry.type === 'measurement') return 'unmeasured';
  if (entry.type === 'incident') return 'failed';
  if (entry.kind === 'ap-offline') return 'failed';
  if (entry.kind === 'roamed') return 'moved';
  return entry.present ? 'joined' : 'left';
}

/** How much of a stretch the spans cover, counting an overlap once. */
function covered(spans: readonly [number, number][], from: number, until: number) {
  let total = 0;
  let reached = from;
  for (const [start, end] of [...spans].sort((a, b) => a[0] - b[0])) {
    const low = Math.max(start, reached);
    const high = Math.min(end, until);
    if (high <= low) continue;
    total += high - low;
    reached = high;
  }
  return total;
}

/**
 * How much of an hour every reading source read. A filter of incidents is about Homora's own
 * checks, so only the time they could not measure counts there.
 */
function readOf(data: NetworkEvents, incidentsOnly: boolean, from: number, until: number) {
  if (incidentsOnly) {
    const unmeasured = data.entries.some(
      (entry) =>
        entry.type === 'measurement' && entry.at < until && (entry.until ?? data.to) > from,
    );
    return unmeasured ? 'partial' : 'all';
  }
  const shares = data.sources
    .filter((source) => source.consented)
    .map((source) => {
      const spans = data.entries.flatMap((entry): [number, number][] =>
        entry.type === 'gap' &&
        entry.kind === 'unread' &&
        entry.source.connectionId === source.connectionId
          ? [[entry.at, entry.until ?? data.to]]
          : [],
      );
      // Before the first reading still kept, nothing was read either.
      spans.push([from, source.since ?? data.to]);
      const incomplete = data.entries.some(
        (entry) =>
          entry.type === 'gap' &&
          entry.kind === 'incomplete' &&
          entry.source.connectionId === source.connectionId &&
          entry.at < until &&
          (entry.until ?? data.to) >= from,
      );
      return { share: covered(spans, from, until) / (until - from), incomplete };
    });
  // With no source reading clients, the hour holds only what Homora's own checks recorded.
  if (shares.length === 0) return 'all';
  if (shares.every(({ share }) => share >= 1)) return 'none';
  return shares.some(({ share, incomplete }) => share > 0 || incomplete) ? 'partial' : 'all';
}

/**
 * Where the hour under way started, in the zone dates are shown in. Counted back from the instant
 * itself: setting the clock's minutes to zero picks the earlier of two hours that read alike.
 */
const hourStart = (at: number) => at - dates().parts(at).minute * 60_000 - (at % 60_000);

/** Newest first, the hour under way included; each row is one real hour. */
export function dayHours(data: NetworkEvents, incidentsOnly: boolean): DayHour[] {
  const current = hourStart(data.to);
  const starts = Array.from({ length: HOURS }, (_, index) => current - index * HOUR);
  const labels = formatHours(starts);
  const oldest = data.truncated
    ? Math.min(...data.entries.map((entry) => timeOf(entry)))
    : -Infinity;
  return starts.map((start, index): DayHour => {
    const until = Math.max(start + 1, Math.min(start + HOUR, data.to));
    const marks = data.entries.flatMap((entry) => {
      const at = timeOf(entry);
      const mark = markOf(entry);
      return mark && at >= start && at < start + HOUR ? [{ id: entry.id, mark }] : [];
    });
    const { time, offset } = labels[index]!;
    return {
      time,
      offset,
      start,
      marks,
      read: until <= oldest ? 'unloaded' : readOf(data, incidentsOnly, start, until),
    };
  });
}

/** What the list shows for a chosen hour: what happened in it and the gaps that touch it. */
export function entriesOfHour(data: NetworkEvents, start: number) {
  return data.entries.filter((entry) =>
    entry.type === 'gap'
      ? entry.at < start + HOUR && (entry.until ?? data.to) >= start
      : timeOf(entry) >= start && timeOf(entry) < start + HOUR,
  );
}

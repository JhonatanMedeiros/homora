/** What all the public references together answered, hour by hour. */
import type { UptimeSummary } from '@homora/shared';

export type Hour = { start: string; status: 'up' | 'partial' | 'down' | 'unknown' };

const HOURS = 24;

/** The buckets of one range line up across services, so they are joined by their place in it. */
export function hoursOf(summaries: readonly UptimeSummary[]): Hour[] {
  const starts: string[] = [];
  const answers: Set<Hour['status']>[] = [];
  for (const { buckets } of summaries)
    buckets.forEach((bucket, index) => {
      const hour = Math.floor((index * HOURS) / buckets.length);
      starts[hour] ??= bucket.start;
      // A check that says nothing counts for neither side.
      (answers[hour] ??= new Set()).add(bucket.status);
    });
  return starts.map((start, hour) => {
    const found = answers[hour]!;
    found.delete('unknown');
    if (found.size === 0) return { start, status: 'unknown' };
    const [only] = found;
    return { start, status: found.size === 1 ? only! : 'partial' };
  });
}

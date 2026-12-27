import { describe, expect, it } from 'vitest';
import type { UptimeSummary } from '@homora/shared';
import { hoursOf } from './hours';

type Status = UptimeSummary['buckets'][number]['status'];

/** A day of half-hour buckets, `up` except where `said` states otherwise. */
function summary(said: Record<number, Status>): UptimeSummary {
  const buckets = Array.from({ length: 48 }, (_, index) => ({
    start: new Date(Date.UTC(2026, 0, 1, 0, index * 30)).toISOString(),
    status: said[index] ?? 'up',
  }));
  return { range: '24h', buckets } as unknown as UptimeSummary;
}

describe('the hours of the references', () => {
  it('joins the two halves of an hour and every reference', () => {
    const hours = hoursOf([
      summary({ 2: 'down', 3: 'down', 4: 'down', 6: 'unknown', 7: 'unknown', 8: 'partial' }),
      summary({ 2: 'down', 3: 'down', 6: 'unknown', 7: 'unknown', 10: 'unknown' }),
    ]);
    expect(hours).toHaveLength(24);
    expect(hours[0]).toEqual({ start: '2026-01-01T00:00:00.000Z', status: 'up' });
    // Down only when every measured check said so.
    expect(hours[1]!.status).toBe('down');
    expect(hours[2]!.status).toBe('partial');
    // Nothing measured is neither answer.
    expect(hours[3]!.status).toBe('unknown');
    expect(hours[4]!.status).toBe('partial');
    // A half nobody checked takes nothing from the half that answered.
    expect(hours[5]!.status).toBe('up');
  });

  it('says nothing without a history', () => {
    expect(hoursOf([])).toEqual([]);
  });
});

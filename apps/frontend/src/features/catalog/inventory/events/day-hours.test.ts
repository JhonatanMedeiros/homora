import { describe, expect, it } from 'vitest';
import type { NetworkEventEntry, NetworkEvents } from '@homora/contracts';
import { dayHours, entriesOfHour } from './day-hours';

// Local time, as the rows are: the expectations hold in any time zone.
const now = new Date(2026, 0, 2, 10, 30).getTime();
const at = (hour: number, minute = 0) => new Date(2026, 0, 2, hour, minute).getTime();
const source = { connectionId: 1, name: 'Synthetic controller' };

const change = (id: string, when: number, more: object = {}): NetworkEventEntry => ({
  type: 'change',
  id,
  at: when,
  since: when - 60_000,
  lastAt: when,
  changes: 1,
  kind: 'connected',
  present: true,
  source,
  client: null,
  fromAccessPoint: null,
  toAccessPoint: null,
  ...more,
});
const gap = (from: number, until: number, kind: 'unread' | 'incomplete' = 'unread') =>
  ({
    type: 'gap',
    id: `gap-${from}`,
    at: from,
    until,
    kind,
    failure: null,
    stretches: 1,
    source,
  }) satisfies NetworkEventEntry;

const day = (entries: NetworkEventEntry[], more: Partial<NetworkEvents> = {}): NetworkEvents => ({
  from: now - 24 * 3_600_000,
  to: now,
  entries,
  truncated: false,
  sources: [{ ...source, consented: true, since: at(6) }],
  devices: [],
  ...more,
});
const hourAt = (data: NetworkEvents, hour: number) =>
  dayHours(data, false).find((item) => item.start === at(hour))!;

describe('the day hour by hour', () => {
  it('lists 24 hours, newest first, each with what happened in it', () => {
    const data = day([
      change('a', at(10, 5)),
      change('b', at(9, 59), { kind: 'left', present: false }),
      change('c', at(9), { kind: 'roamed' }),
    ]);
    const hours = dayHours(data, false);
    expect(hours).toHaveLength(24);
    expect(hours[0]!.start).toBe(at(10));
    expect(hours[0]!.marks.map((mark) => mark.mark)).toEqual(['joined']);
    expect(hours[1]!.marks.map((mark) => mark.mark)).toEqual(['left', 'moved']);
  });

  it('keeps a gap apart from a quiet hour', () => {
    const data = day([gap(at(7), at(8)), gap(at(8, 15), at(8, 45))]);
    expect(hourAt(data, 7).read).toBe('none');
    expect(hourAt(data, 8).read).toBe('partial');
    expect(hourAt(data, 9).read).toBe('all');
    // Before the first reading that is kept.
    expect(hourAt(data, 5).read).toBe('none');
    expect(hourAt(day([gap(at(9), at(9), 'incomplete')]), 9).read).toBe('partial');
  });

  it('needs every source to have missed an hour to call it unread', () => {
    const data = day([gap(at(7), at(8))], {
      sources: [
        { ...source, consented: true, since: at(0) },
        { connectionId: 2, name: 'Router', consented: true, since: at(0) },
      ],
    });
    expect(hourAt(data, 7).read).toBe('partial');
  });

  it('does not call quiet what a shortened list left out', () => {
    const data = day([change('a', at(9, 30))], { truncated: true });
    expect(hourAt(data, 9).read).toBe('all');
    expect(hourAt(data, 8).read).toBe('unloaded');
  });

  it('gives a chosen hour its entries and the gaps that touch it', () => {
    const data = day([change('a', at(9, 30)), gap(at(8, 50), at(9, 10)), change('b', at(8, 10))]);
    expect(entriesOfHour(data, at(9)).map((entry) => entry.id)).toEqual(['a', `gap-${at(8, 50)}`]);
  });
});

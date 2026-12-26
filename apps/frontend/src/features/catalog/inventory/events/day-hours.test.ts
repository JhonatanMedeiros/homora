import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { NetworkEventEntry, NetworkEvents } from '@homora/contracts';
import { setDatePreference } from '@/lib/date-preferences';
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
const timeOfChange = (entry: NetworkEventEntry) => (entry.type === 'change' ? entry.at : 0);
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

/** Instants are written in UTC and the zone is set here, whatever the machine's own is. */
describe('the day when the clocks change', () => {
  const HOUR = 3_600_000;
  let machine: string | undefined;
  beforeEach(() => {
    machine = process.env.TZ;
  });
  afterEach(() => {
    if (machine === undefined) delete process.env.TZ;
    else process.env.TZ = machine;
    setDatePreference('timeZone', '');
  });

  // The new time starts at 2026-03-08T07:00Z and ends at 2026-11-01T06:00Z in New York; in Lord
  // Howe it ends at 2026-04-04T15:00Z and starts at 2026-10-03T15:30Z, by half an hour.
  it.each([
    ['America/New_York', '2026-11-01T06:30:00Z', '01:00 GMT-5', '01:00 GMT-4'],
    ['America/New_York', '2026-11-01T07:30:00Z', '02:00', '01:00 GMT-5'],
    // Yesterday's 03:00 is in the list too: 24 real hours span 25 of the clock that day.
    ['America/New_York', '2026-03-08T07:30:00Z', '03:00 GMT-4', '01:00'],
    ['America/New_York', '2026-03-09T03:30:00Z', '23:00 GMT-4', '22:00'],
    ['Australia/Lord_Howe', '2026-04-04T15:10:00Z', '01:30', '00:30'],
    ['Australia/Lord_Howe', '2026-04-04T16:30:00Z', '03:00', '02:00'],
    ['Australia/Lord_Howe', '2026-10-03T15:35:00Z', '01:30', '00:30'],
  ])('keeps the hour under way and every real hour once in %s at %s', (zone, iso, first, next) => {
    process.env.TZ = zone;
    setDatePreference('hourFormat', '24h');
    const to = Date.parse(iso);
    // One event every quarter of an hour, the last one a minute ago.
    const events = Array.from({ length: 92 }, (_, index) =>
      change(`e${index}`, to - 60_000 - index * (HOUR / 4)),
    );
    const hours = dayHours({ ...day(events), from: to - 24 * HOUR, to }, false);
    expect(hours[0]!.start).toBeLessThanOrEqual(to);
    expect(hours[0]!.start + HOUR).toBeGreaterThan(to);
    expect(hours.slice(1).map((hour, index) => hours[index]!.start - hour.start)).toEqual(
      Array.from({ length: 23 }, () => HOUR),
    );
    const shown = hours.flatMap((hour) => hour.marks.map((mark) => mark.id));
    expect(shown.length).toBe(new Set(shown).size);
    const within = events.filter((event) => timeOfChange(event) >= hours.at(-1)!.start);
    expect(shown.length).toBe(within.length);
    const labels = hours.map((hour) => [hour.time, hour.offset].filter(Boolean).join(' '));
    expect(new Set(labels).size).toBe(24);
    expect(labels.slice(0, 2)).toEqual([first, next]);
    setDatePreference('hourFormat', 'auto');
  });

  it('follows the zone chosen for dates, not the machine one', () => {
    process.env.TZ = 'UTC';
    setDatePreference('timeZone', 'Australia/Lord_Howe');
    const to = Date.parse('2026-07-01T06:10:00Z');
    const [current] = dayHours({ ...day([]), from: to - 24 * HOUR, to }, false);
    // 16:40 there, so the hour under way started at 16:00, half past the hour in UTC.
    expect(current!.start).toBe(Date.parse('2026-07-01T05:30:00Z'));
  });
});

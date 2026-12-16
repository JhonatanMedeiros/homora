import { describe, expect, it } from 'vitest';
import type { WallpaperChoice } from './appearance-theme.js';
import {
  parseWallpaperPlan,
  type WallpaperPlan,
  type WallpaperRule,
} from './appearance-wallpaper-plan.js';
import {
  decideWallpaper,
  nextWallpaperChange,
  seasonOf,
  wallClock,
  type ScheduleContext,
} from './appearance-wallpaper-schedule.js';

const picture = (digit: string): WallpaperChoice => ({
  asset: digit.repeat(32),
  position: 'fill',
  dim: 40,
});
const [a, b, c, fallback] = [picture('a'), picture('b'), picture('c'), picture('f')];

const plan = (rules: WallpaperRule[], patch: Partial<WallpaperPlan> = {}): WallpaperPlan => ({
  rules,
  fallback,
  timeZone: 'UTC',
  hemisphere: 'north',
  dayStart: '07:00',
  dayEnd: '19:00',
  ...patch,
});

const at = (iso: string, patch: Partial<ScheduleContext> = {}): ScheduleContext => ({
  now: Date.parse(iso),
  browserTimeZone: 'UTC',
  ...patch,
});

const shown = (value: WallpaperPlan, iso: string, patch: Partial<ScheduleContext> = {}) =>
  decideWallpaper(value, at(iso, patch)).wallpaper?.asset[0];

const nextAt = (value: WallpaperPlan, iso: string) => {
  const next = nextWallpaperChange(value, at(iso));
  return next && new Date(next.at).toISOString();
};

const evening: WallpaperRule = {
  when: { type: 'time', from: '22:00', to: '06:00' },
  wallpapers: [a],
};

describe('parseWallpaperPlan', () => {
  const valid = plan([evening]);

  it('keeps a valid plan as it is', () => {
    expect(parseWallpaperPlan(JSON.parse(JSON.stringify(valid)))).toEqual(valid);
  });

  it.each([
    ['no rules', { rules: [] }],
    ['too many rules', { rules: Array.from({ length: 21 }, () => evening) }],
    ['a window of no length', { rules: [{ ...evening, when: window('10:00', '10:00') }] }],
    ['a window that flashes', { rules: [{ ...evening, when: window('10:00', '10:04') }] }],
    ['a gap that flashes', { rules: [{ ...evening, when: window('10:00', '09:58') }] }],
    ['a time that does not exist', { rules: [{ ...evening, when: window('24:00', '02:00') }] }],
    [
      'rotation faster than allowed',
      { rules: [{ ...evening, wallpapers: [a, b], everyMinutes: 1 }] },
    ],
    ['rotation without an interval', { rules: [{ ...evening, wallpapers: [a, b] }] }],
    ['an interval with one picture', { rules: [{ ...evening, everyMinutes: 10 }] }],
    ['a rule without pictures', { rules: [{ ...evening, wallpapers: [] }] }],
    ['an unknown condition', { rules: [{ ...evening, when: { type: 'moon' } }] }],
    ['an unknown time zone', { timeZone: 'Mars/Olympus' }],
    ['a day that ends before it starts', { dayStart: '19:00', dayEnd: '07:00' }],
    ['a location', { latitude: 1 }],
  ])('refuses %s', (_name, patch) => {
    expect(parseWallpaperPlan({ ...valid, ...patch })).toBeNull();
  });
});

function window(from: string, to: string) {
  return { type: 'time' as const, from, to };
}

const without = (...missing: WallpaperChoice[]) => ({
  usable: (choice: WallpaperChoice) => !missing.includes(choice),
});

describe('decideWallpaper', () => {
  it('handles a window across midnight, start included and end excluded', () => {
    const value = plan([evening]);
    expect(shown(value, '2026-03-10T21:59:00Z')).toBe('f');
    expect(shown(value, '2026-03-10T22:00:00Z')).toBe('a');
    expect(shown(value, '2026-03-11T00:00:00Z')).toBe('a');
    expect(shown(value, '2026-03-11T05:59:00Z')).toBe('a');
    expect(shown(value, '2026-03-11T06:00:00Z')).toBe('f');
  });

  it('counts an overnight window on the day it started', () => {
    // 2026-03-13 is a Friday.
    const value = plan([{ ...evening, when: { ...window('22:00', '06:00'), days: [5] } }]);
    expect(shown(value, '2026-03-13T23:00:00Z')).toBe('a');
    expect(shown(value, '2026-03-14T05:00:00Z')).toBe('a');
    expect(shown(value, '2026-03-13T05:00:00Z')).toBe('f');
    expect(shown(value, '2026-03-14T23:00:00Z')).toBe('f');
  });

  it('shows the first rule that matches when several do', () => {
    const value = plan([evening, { when: { type: 'always' }, wallpapers: [b] }]);
    expect(decideWallpaper(value, at('2026-03-10T23:00:00Z'))).toEqual({ rule: 0, wallpaper: a });
    expect(decideWallpaper(value, at('2026-03-10T12:00:00Z'))).toEqual({ rule: 1, wallpaper: b });
  });

  it('rotates on the wall clock, the same on every reload', () => {
    const value = plan([{ when: { type: 'always' }, wallpapers: [a, b, c], everyMinutes: 30 }]);
    const sequence = ['00:00', '00:29', '00:30', '01:00', '01:30'].map((time) =>
      shown(value, `2026-03-10T${time}:00Z`),
    );
    expect(sequence).toEqual(['a', 'a', 'b', 'c', 'a']);
  });

  it('follows the seasons of each hemisphere', () => {
    expect([1, 3, 6, 9, 12].map((month) => seasonOf(month, 'north'))).toEqual([
      'winter',
      'spring',
      'summer',
      'autumn',
      'winter',
    ]);
    const value = plan([{ when: { type: 'season', season: 'summer' }, wallpapers: [a] }]);
    expect(shown(value, '2026-06-01T00:00:00Z')).toBe('a');
    expect(shown(value, '2026-05-31T23:59:00Z')).toBe('f');
    const south = { ...value, hemisphere: 'south' as const };
    expect(shown(south, '2026-12-01T00:00:00Z')).toBe('a');
    expect(shown(south, '2026-06-01T00:00:00Z')).toBe('f');
  });

  it('uses the local window for daylight and prefers a fresh reading', () => {
    const value = plan([{ when: { type: 'daylight', phase: 'night' }, wallpapers: [a] }]);
    const noon = '2026-03-10T12:00:00Z';
    expect(shown(value, noon)).toBe('f');
    expect(shown(value, '2026-03-10T19:00:00Z')).toBe('a');
    const reading = { condition: 'clear', isDay: false, fetchedAt: Date.parse(noon) - 60_000 };
    expect(shown(value, noon, { weather: reading })).toBe('a');
    const stale = { ...reading, fetchedAt: Date.parse(noon) - 61 * 60_000 };
    expect(shown(value, noon, { weather: stale })).toBe('f');
  });

  it('skips weather rules without a fresh reading', () => {
    const value = plan([
      { when: { type: 'sky', sky: ['rain'] }, wallpapers: [a] },
      { when: { type: 'always' }, wallpapers: [b] },
    ]);
    const now = '2026-03-10T12:00:00Z';
    const reading = { condition: 'drizzle', isDay: null, fetchedAt: Date.parse(now) };
    expect(shown(value, now, { weather: reading })).toBe('a');
    expect(shown(value, now)).toBe('b');
    expect(shown(value, now, { weather: { ...reading, condition: 'unknown' } })).toBe('b');
    expect(shown(value, '2026-03-10T14:00:00Z', { weather: reading })).toBe('b');
  });

  it('passes over pictures that cannot be shown', () => {
    const value = plan([
      { when: { type: 'always' }, wallpapers: [a, b], everyMinutes: 30 },
      { when: { type: 'always' }, wallpapers: [c] },
    ]);
    const now = '2026-03-10T00:00:00Z';
    expect(shown(value, now, without(a))).toBe('b');
    expect(shown(value, now, without(a, b))).toBe('c');
    expect(shown(value, now, without(a, b, c))).toBe('f');
    expect(shown(value, now, without(a, b, c, fallback))).toBeUndefined();
  });

  it('reads the clock of the zone of the plan, through daylight saving', () => {
    const value = plan([{ ...evening, when: window('01:00', '03:00') }], {
      timeZone: 'America/New_York',
    });
    // 2026-03-08: 02:00 jumps to 03:00 in New York.
    expect(shown(value, '2026-03-08T06:30:00Z')).toBe('a');
    expect(shown(value, '2026-03-08T07:00:00Z')).toBe('f');
    expect(wallClock(Date.parse('2026-03-08T07:00:00Z'), 'America/New_York').minutes).toBe(180);
    // A plan that follows the browser uses its zone.
    const local = { ...value, timeZone: 'browser' };
    expect(shown(local, '2026-03-08T06:30:00Z', { browserTimeZone: 'America/New_York' })).toBe('a');
    expect(shown(local, '2026-03-08T06:30:00Z')).toBe('f');
  });
});

describe('nextWallpaperChange', () => {
  it('finds the end of the window and the start of the next one', () => {
    const value = plan([evening]);
    expect(nextAt(value, '2026-03-10T23:10:30Z')).toBe('2026-03-11T06:00:00.000Z');
    expect(nextAt(value, '2026-03-11T12:00:00Z')).toBe('2026-03-11T22:00:00.000Z');
  });

  it('finds the next rotation and the next season', () => {
    const rotating = plan([{ when: { type: 'always' }, wallpapers: [a, b], everyMinutes: 45 }]);
    expect(nextAt(rotating, '2026-03-10T00:10:00Z')).toBe('2026-03-10T00:45:00.000Z');
    const seasonal = plan([{ when: { type: 'season', season: 'summer' }, wallpapers: [a] }]);
    expect(nextAt(seasonal, '2026-03-10T00:10:00Z')).toBe('2026-06-01T00:00:00.000Z');
  });

  it('lands on the right time across daylight saving', () => {
    const value = plan([{ ...evening, when: window('09:00', '10:00') }], {
      timeZone: 'America/New_York',
    });
    expect(nextAt(value, '2026-03-07T20:00:00Z')).toBe('2026-03-08T13:00:00.000Z');
    expect(nextAt(value, '2026-10-31T20:00:00Z')).toBe('2026-11-01T14:00:00.000Z');
  });

  it('says nothing when the picture never changes', () => {
    expect(
      nextAt(plan([{ when: { type: 'always' }, wallpapers: [a] }]), '2026-03-10T00:00:00Z'),
    ).toBeNull();
  });
});

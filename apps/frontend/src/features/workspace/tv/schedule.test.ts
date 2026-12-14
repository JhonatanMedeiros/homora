import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { conflicts, nextChange, ruleSchema, rulesAt, type TvRule } from './schedule';

beforeAll(() => {
  // A zone with daylight saving: clocks jump from 02:00 to 03:00 on 8 March 2026.
  vi.stubEnv('TZ', 'America/New_York');
});
afterAll(() => {
  vi.unstubAllEnvs();
});

const rule = (id: string, change: Partial<TvRule> = {}): TvRule =>
  ruleSchema.parse({
    id,
    kind: 'dim',
    days: [0, 1, 2, 3, 4, 5, 6],
    from: '22:00',
    to: '06:00',
    ...change,
  });
const at = (day: number, hours: number, minutes = 0) =>
  new Date(2026, 2, day, hours, minutes).getTime();
const dimAt = (rules: TvRule[], time: number) => rulesAt(rules, time).dim?.id;

it('carries a span across midnight, on the day it started', () => {
  // 6 March 2026 is a Friday.
  const friday = [rule('night', { days: [5] })];
  expect(dimAt(friday, at(6, 23))).toBe('night');
  expect(dimAt(friday, at(7, 5, 59))).toBe('night');
  expect(dimAt(friday, at(7, 6))).toBeUndefined();
  expect(dimAt(friday, at(7, 23))).toBeUndefined();
});

it('keeps each kind independent and lets the first overlapping rule win', () => {
  const rules = [rule('a'), rule('b', { from: '23:00' }), rule('q', { kind: 'quiet' })];
  const inForce = rulesAt(rules, at(10, 23, 30));
  expect([inForce.dim?.id, inForce.quiet?.id, inForce.profile]).toEqual(['a', 'q', undefined]);
  expect([...conflicts(rules)]).toEqual(['b']);
});

it('finds the next change across the hour daylight saving skips', () => {
  const rules = [rule('early', { from: '02:30', to: '04:00' })];
  // 02:30 does not exist that night, so the rule starts as the clock reads 03:00.
  expect(nextChange(rules, at(8, 1, 30))!.at).toBe(at(8, 3));
  expect(nextChange(rules, at(8, 3, 30))!.at).toBe(at(8, 4));
  expect(nextChange([], at(8, 1))).toBeNull();
});

it('follows the time zone the display is in', () => {
  const noon = [rule('noon', { from: '12:00', to: '13:00' })];
  const moment = Date.UTC(2026, 5, 10, 16, 30);
  expect(dimAt(noon, moment)).toBe('noon');
  vi.stubEnv('TZ', 'UTC');
  expect(dimAt(noon, moment)).toBeUndefined();
  vi.stubEnv('TZ', 'America/New_York');
});

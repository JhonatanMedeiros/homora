// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it } from 'vitest';
import { groupByDay, type ActivityEvent } from './activity/activity-model';
import { fromLocalInput, toLocalInput } from './maintenance/maintenance-view';
import { heatDays } from './service-details/detail-view';
import { setDatePreference } from '@/lib/date-preferences';

beforeEach(() => {
  localStorage.clear();
  setDatePreference('timeZone', 'Asia/Tokyo');
});
afterEach(() => localStorage.clear());

// 2026-12-23 20:00 UTC is already the 24th in Tokyo.
const at = Date.UTC(2026, 11, 23, 20);

it('groups activity by the day of the chosen zone', () => {
  const event = { createdAt: at } as ActivityEvent;
  expect(groupByDay([event], new Date(Date.UTC(2026, 11, 24, 3)))[0]!.label).toBe('today');
  expect(groupByDay([event], new Date(Date.UTC(2026, 11, 25, 3)))[0]!.label).toBe('yesterday');
});

it('counts checks on the day of the chosen zone', () => {
  const today = heatDays([{ hour: at, up: 3, down: 1, unknown: 0 }], at, 2).at(-1)!;
  expect(today.date.getTime()).toBe(Date.UTC(2026, 11, 23, 15));
  expect(today.pct).toBe(75);
});

it('reads the maintenance fields in the chosen zone', () => {
  expect(toLocalInput(at)).toBe('2026-12-24T05:00');
  expect(fromLocalInput('2026-12-24T05:00')).toBe(at);
});

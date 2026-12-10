import { expect, it } from 'vitest';
import { alertScheduleSchema } from '@homora/contracts';
import { nextNotificationWindow } from './alert-schedule.js';

it('uses the configured local timezone and handles windows crossing midnight', () => {
  const schedule = alertScheduleSchema.parse({
    timeZone: 'America/Sao_Paulo',
    windows: [{ day: 1, startMinute: 23 * 60, endMinute: 60 }],
  });
  const inWindow = Date.parse('2026-12-08T03:30:00Z');
  expect(nextNotificationWindow(schedule, inWindow)).toBe(inWindow);
  expect(nextNotificationWindow(schedule, Date.parse('2026-12-07T12:00:00Z'))).toBe(
    Date.parse('2026-12-08T02:00:00Z'),
  );
});

it('skips nonexistent daylight-saving minutes and includes both repeated minutes', () => {
  const spring = alertScheduleSchema.parse({
    timeZone: 'America/New_York',
    windows: [{ day: 0, startMinute: 150, endMinute: 151 }],
  });
  expect(nextNotificationWindow(spring, Date.parse('2026-03-08T06:00:00Z'))).toBe(
    Date.parse('2026-03-15T06:30:00Z'),
  );
  const autumn = alertScheduleSchema.parse({
    timeZone: 'America/New_York',
    windows: [{ day: 0, startMinute: 90, endMinute: 91 }],
  });
  const second = Date.parse('2026-11-01T06:30:00Z');
  expect(nextNotificationWindow(autumn, second)).toBe(second);
});

it('rejects unknown zones and empty or zero-length windows', () => {
  expect(
    alertScheduleSchema.safeParse({
      timeZone: 'Not/A_Zone',
      windows: [{ day: 1, startMinute: 1, endMinute: 2 }],
    }).success,
  ).toBe(false);
  expect(
    alertScheduleSchema.safeParse({
      timeZone: 'UTC',
      windows: [{ day: 1, startMinute: 1, endMinute: 1 }],
    }).success,
  ).toBe(false);
});

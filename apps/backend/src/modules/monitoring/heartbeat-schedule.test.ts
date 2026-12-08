import { describe, expect, it } from 'vitest';
import {
  heartbeatDeadlinePassed,
  selectHeartbeatOccurrence,
  nextHeartbeatOccurrence,
} from './heartbeat-schedule.js';

const first = { scheduledAt: 600, acceptsFrom: 300, deadline: 1500, satisfied: false };
const second = { scheduledAt: 1200, acceptsFrom: 900, deadline: 2100, satisfied: false };

describe('heartbeat occurrence selection', () => {
  it('accepts both endpoints and rejects arrivals outside the window', () => {
    expect(selectHeartbeatOccurrence([first], 300)).toEqual(first);
    expect(selectHeartbeatOccurrence([first], 1500)).toEqual(first);
    expect(selectHeartbeatOccurrence([first], 299)).toBeUndefined();
    expect(selectHeartbeatOccurrence([first], 1501)).toBeUndefined();
    expect(heartbeatDeadlinePassed(1500, 1500)).toBe(false);
    expect(heartbeatDeadlinePassed(1500, 1501)).toBe(true);
  });

  it('chooses the closest unsatisfied occurrence, breaking ties toward the earlier one', () => {
    expect(selectHeartbeatOccurrence([first, second], 1200)).toEqual(second);
    expect(selectHeartbeatOccurrence([second, first], 900)).toEqual(first);
    expect(selectHeartbeatOccurrence([first, { ...second, satisfied: true }], 1200)).toEqual(first);
  });

  it('does not select a satisfied or expired occurrence', () => {
    expect(selectHeartbeatOccurrence([{ ...first, satisfied: true }], 600)).toBeUndefined();
    expect(selectHeartbeatOccurrence([first, second], 2101)).toBeUndefined();
  });
});

describe('heartbeat schedules', () => {
  it('advances intervals from their anchor, strictly after the input', () => {
    const schedule = { kind: 'interval' as const, intervalMs: 60_000, anchor: 120_000 };
    expect(nextHeartbeatOccurrence(schedule, 1)).toBe(120_000);
    expect(nextHeartbeatOccurrence(schedule, 120_000)).toBe(180_000);
    expect(() => nextHeartbeatOccurrence({ ...schedule, intervalMs: 0 }, 0)).toThrow(
      'Invalid interval',
    );
  });

  it('skips nonexistent local times and includes both repeated local times', () => {
    const schedule = { kind: 'times' as const, times: ['02:30'], timezone: 'America/New_York' };
    expect(
      new Date(nextHeartbeatOccurrence(schedule, Date.parse('2026-03-08T05:00:00Z'))).toISOString(),
    ).toBe('2026-03-09T06:30:00.000Z');
    const repeated = { ...schedule, times: ['01:30'] };
    const firstRepeat = nextHeartbeatOccurrence(repeated, Date.parse('2026-11-01T04:00:00Z'));
    expect(new Date(firstRepeat).toISOString()).toBe('2026-11-01T05:30:00.000Z');
    expect(new Date(nextHeartbeatOccurrence(repeated, firstRepeat)).toISOString()).toBe(
      '2026-11-01T06:30:00.000Z',
    );
  });

  it('applies cron day-of-month or day-of-week and validates fields', () => {
    const schedule = { kind: 'cron' as const, expression: '0 9 15 * 1', timezone: 'UTC' };
    expect(
      new Date(nextHeartbeatOccurrence(schedule, Date.parse('2026-12-01T00:00:00Z'))).toISOString(),
    ).toBe('2026-12-07T09:00:00.000Z');
    expect(() => nextHeartbeatOccurrence({ ...schedule, expression: '60 9 * * *' }, 0)).toThrow(
      'Invalid cron field',
    );
  });
});

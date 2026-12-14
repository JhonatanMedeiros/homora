import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SCHEDULE,
  nextSwitch,
  parseSchedule,
  resolveTheme,
  scheduledTheme,
} from './theme-mode';

const at = (time: string, day = 14) => new Date(`2026-12-${day}T${time}:00`);

describe('scheduled theme', () => {
  it.each([
    ['06:59', 'dark'],
    ['07:00', 'light'],
    ['18:59', 'light'],
    ['19:00', 'dark'],
    ['00:00', 'dark'],
  ])('at %s is %s', (time, theme) => {
    expect(scheduledTheme(DEFAULT_SCHEDULE, at(time))).toBe(theme);
  });

  it('keeps a light period that runs past midnight', () => {
    const night = { light: '22:00', dark: '06:00' };
    expect(scheduledTheme(night, at('23:00'))).toBe('light');
    expect(scheduledTheme(night, at('03:00'))).toBe('light');
    expect(scheduledTheme(night, at('12:00'))).toBe('dark');
  });

  it('finds the next switch, on the next day when today has none left', () => {
    expect(nextSwitch(DEFAULT_SCHEDULE, at('12:00'))).toBe(at('19:00').getTime());
    expect(nextSwitch(DEFAULT_SCHEDULE, at('20:00'))).toBe(at('07:00', 15).getTime());
  });

  it.each([null, 'x', '{"light":"25:00","dark":"19:00"}', '{"light":"07:00","dark":"07:00"}'])(
    'falls back to the default times for %s',
    (value) => {
      expect(parseSchedule(value)).toEqual(DEFAULT_SCHEDULE);
    },
  );
});

describe('resolved theme', () => {
  const input = {
    mode: 'schedule' as const,
    schedule: DEFAULT_SCHEDULE,
    system: 'light' as const,
    date: at('12:00'),
  };
  const override = { theme: 'dark' as const, base: 'light' as const, until: at('19:00').getTime() };

  it('keeps a manual switch only until the schedule moves on', () => {
    expect(resolveTheme({ ...input, override }).theme).toBe('dark');
    expect(resolveTheme({ ...input, override, date: at('19:30') }).overridden).toBe(false);
    // The computer slept through a whole day: the old switch no longer applies.
    expect(resolveTheme({ ...input, override, date: at('12:00', 15) }).theme).toBe('light');
  });

  it('follows the system only in system mode', () => {
    const fixed = resolveTheme({ ...input, mode: 'dark', override });
    expect(fixed.theme).toBe('dark');
    const system = resolveTheme({ ...input, mode: 'system', system: 'dark', override });
    expect(system).toEqual({ theme: 'dark', overridden: false });
  });
});

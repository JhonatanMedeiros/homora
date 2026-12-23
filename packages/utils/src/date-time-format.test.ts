import { describe, expect, it } from 'vitest';
import {
  createDateTime,
  defaultDatePreferences,
  type DatePreferences,
} from './date-time-format.js';
import { addDays, zonedDayKey, zonedInputToInstant, zonedTimeOn } from './zoned-time.js';

const at = Date.UTC(2026, 11, 23, 0, 5);
const short = { dateStyle: 'short', timeStyle: 'short' } as const;
const dates = (locale: string, preferences: Partial<DatePreferences> = {}) =>
  createDateTime(locale, { ...defaultDatePreferences, timeZone: 'UTC', ...preferences });

describe('createDateTime', () => {
  it('keeps the language format while everything is automatic', () => {
    expect(dates('en').format(at, short)).toBe('12/23/26, 12:05 AM');
    expect(dates('pt-BR').format(at, short)).toBe('23/12/2026, 00:05');
  });

  it('reorders numeric dates and keeps the time', () => {
    expect(dates('en', { dateOrder: 'dmy' }).format(at, short)).toBe('23/12/2026, 12:05 AM');
    expect(dates('pt-BR', { dateOrder: 'mdy' }).format(at, short)).toBe('12/23/2026, 00:05');
    expect(dates('en', { dateOrder: 'ymd' }).format(at, short)).toBe('2026-12-23, 12:05 AM');
    expect(dates('en', { dateOrder: 'dmy' }).format(at, { day: '2-digit', month: '2-digit' })).toBe(
      '23/12',
    );
  });

  it('keeps month names in the interface language', () => {
    const medium = { dateStyle: 'medium' } as const;
    expect(dates('en', { dateOrder: 'dmy' }).format(at, medium)).toBe('23 Dec 2026');
    expect(dates('en', { dateOrder: 'mdy' }).format(at, medium)).toBe('Dec 23, 2026');
    expect(dates('pt-BR', { dateOrder: 'mdy' }).format(at, medium)).toBe('23 de dez. de 2026');
  });

  it('applies the hour format unless the caller chose one', () => {
    const time = { hour: '2-digit', minute: '2-digit' } as const;
    expect(dates('en', { hourFormat: '24h' }).format(at, time)).toBe('00:05');
    expect(dates('pt-BR', { hourFormat: '12h' }).format(at, time)).toBe('12:05 AM');
    expect(dates('en', { hourFormat: '24h' }).format(at, { ...time, hour12: true })).toBe(
      '12:05 AM',
    );
  });

  it('shows the chosen zone, and lets an explicit one win', () => {
    const local = dates('pt-BR', { timeZone: 'America/Sao_Paulo' });
    expect(local.format(at, short)).toBe('22/12/2026, 21:05');
    expect(local.format(at, { ...short, timeZone: 'UTC' })).toBe('23/12/2026, 00:05');
    expect(local.dayKey(at)).toBe('2026-12-22');
    expect(dates('en', { dateOrder: 'dmy', timeZone: 'Asia/Tokyo' }).format(at, short)).toBe(
      '23/12/2026, 9:05 AM',
    );
  });
});

describe('zoned time', () => {
  const zone = 'America/New_York';

  it('reads a wall-clock value in the zone', () => {
    expect(zonedInputToInstant('2026-12-23T09:30', zone)).toBe(Date.UTC(2026, 11, 23, 14, 30));
    expect(dates('en', { timeZone: zone }).toInput(Date.UTC(2026, 11, 23, 14, 30))).toBe(
      '2026-12-23T09:30',
    );
  });

  it('rejects a time the clock skips and takes the first of a repeated one', () => {
    expect(zonedInputToInstant('2026-03-08T02:30', zone)).toBeNaN();
    expect(zonedInputToInstant('2026-11-01T01:30', zone)).toBe(Date.UTC(2026, 10, 1, 5, 30));
    expect(zonedInputToInstant('', zone)).toBeNaN();
  });

  it('moves a skipped preset time forward', () => {
    expect(zonedTimeOn('2026-03-08', 2, 0, zone)).toBe(Date.UTC(2026, 2, 8, 7, 0));
  });

  it('counts calendar days across a clock change', () => {
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(zonedDayKey(Date.UTC(2026, 2, 9, 3, 59), zone)).toBe('2026-03-08');
  });
});

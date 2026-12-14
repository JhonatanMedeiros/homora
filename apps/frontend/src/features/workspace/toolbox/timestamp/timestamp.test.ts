import { expect, it } from 'vitest';
import { fromUnix, parseWall, toUnix, type WallParts } from './timestamp';

function unix(value: string, unit: 'seconds' | 'milliseconds', zone = 'UTC', browser = 'UTC') {
  const result = fromUnix(value, unit, zone, browser);
  if (!result.ok) throw new Error(result.error);
  return result.view;
}

function wall(value: string, zone: string, choice = '', browser = 'UTC') {
  const parts = parseWall(value);
  if (!parts) throw new Error('wall');
  return toUnix(parts, zone, browser, choice);
}

const saoPaulo: WallParts = {
  year: 2024,
  month: 6,
  day: 15,
  hour: 15,
  minute: 0,
  second: 0,
  millisecond: 0,
};

it('keeps the unit explicit, including epoch zero, negative time and milliseconds', () => {
  expect(unix('0', 'seconds').utc).toBe('1970-01-01T00:00:00.000Z');
  expect(unix('0', 'seconds').seconds).toBe('0');
  expect(unix('0', 'seconds').milliseconds).toBe('0');
  expect(unix('-1', 'seconds').utc).toBe('1969-12-31T23:59:59.000Z');
  expect(unix('1', 'seconds').utc).toBe('1970-01-01T00:00:01.000Z');
  expect(unix('1', 'milliseconds').utc).toBe('1970-01-01T00:00:00.001Z');
  expect(unix('1500', 'milliseconds').seconds).toBe('1.5');
  expect(unix('1500', 'milliseconds').milliseconds).toBe('1500');
  expect(fromUnix('', 'seconds', 'UTC', 'UTC')).toMatchObject({ ok: false, error: 'empty' });
  expect(fromUnix('1.5', 'seconds', 'UTC', 'UTC')).toMatchObject({ ok: false, error: 'invalid' });
  expect(fromUnix('8640000000000001', 'milliseconds', 'UTC', 'UTC')).toMatchObject({
    ok: false,
    error: 'range',
  });
});

it('converts a São Paulo civil time and a leap day, and refuses a date that does not exist', () => {
  const converted = toUnix(saoPaulo, 'America/Sao_Paulo', 'UTC');
  if (!converted.ok) throw new Error(converted.error);
  expect(converted.view.utc).toBe('2024-06-15T18:00:00.000Z');
  expect(converted.view.zone.offset).toBe('UTC-03:00');
  expect(converted.view.zone.local).toBe('2024-06-15 15:00:00.000');
  expect(wall('2024-02-29T00:00:00', 'UTC')).toMatchObject({
    ok: true,
    view: { utc: '2024-02-29T00:00:00.000Z' },
  });
  expect(wall('2023-02-29T00:00:00', 'UTC')).toMatchObject({ ok: false, error: 'invalid' });
});

it('requires an explicit offset when the local time is repeated and explains a gap', () => {
  const overlap = wall('2026-11-01T01:30:00', 'America/New_York');
  expect(overlap.ok).toBe(false);
  if (overlap.ok) return;
  expect(overlap.error).toBe('overlap');
  expect(overlap.choices?.map((choice) => choice.utc)).toEqual([
    '2026-11-01T05:30:00.000Z',
    '2026-11-01T06:30:00.000Z',
  ]);
  expect(wall('2026-11-01T01:30:00', 'America/New_York', 'UTC-04:00')).toMatchObject({
    ok: true,
    view: { utc: '2026-11-01T05:30:00.000Z' },
  });
  expect(wall('2026-11-01T01:30:00', 'America/New_York', 'UTC-05:00')).toMatchObject({
    ok: true,
    view: { utc: '2026-11-01T06:30:00.000Z' },
  });
  expect(wall('2026-03-08T02:30:00', 'America/New_York')).toMatchObject({
    ok: false,
    error: 'gap',
  });
});

it('round-trips a millisecond instant through the selected zone', () => {
  const milliseconds = Date.parse('2024-06-15T18:00:00.123Z');
  const forward = unix(
    String(milliseconds),
    'milliseconds',
    'America/Sao_Paulo',
    'America/New_York',
  );
  expect(forward.utc).toBe('2024-06-15T18:00:00.123Z');
  expect(forward.zone.local).toBe('2024-06-15 15:00:00.123');
  expect(forward.browser.offset).toBe('UTC-04:00');
  const back = toUnix(
    forward.zone.parts,
    'America/Sao_Paulo',
    'America/New_York',
    forward.zone.offset,
  );
  expect(back).toMatchObject({ ok: true, view: { milliseconds: String(milliseconds) } });
});

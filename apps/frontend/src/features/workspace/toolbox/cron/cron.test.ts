import { expect, it } from 'vitest';
import { explainCron } from './cron';

const after = '2026-12-01T00:00:00Z';

function ready(expression: string, zone = 'UTC', clock = after) {
  const result = explainCron(expression, zone, clock);
  if (!result.ok) throw new Error(result.error);
  return result;
}

it('uses the heartbeat example and the day-of-month or weekday rule', () => {
  const result = ready('0 9 15 * 1');
  expect(result.eitherDay).toBe(true);
  expect(result.occurrences).toHaveLength(5);
  expect(result.occurrences[0]).toMatchObject({
    utc: '2026-12-07T09:00:00.000Z',
    offset: 'UTC',
  });
  expect(ready('0 9 15 * *').eitherDay).toBe(false);
});

it('walks weekday ranges, steps, a skipped local hour and a repeated local hour', () => {
  expect(ready('0 0 * * 1-5', 'UTC', '2026-12-05T00:00:00Z').occurrences[0]?.utc).toBe(
    '2026-12-07T00:00:00.000Z',
  );
  expect(ready('0 */6 * * *').occurrences[0]?.utc).toBe('2026-12-01T06:00:00.000Z');
  expect(ready('30 2 * * *', 'America/New_York', '2026-03-08T05:00:00Z').occurrences[0]?.utc).toBe(
    '2026-03-09T06:30:00.000Z',
  );
  const repeated = ready('30 1 * * *', 'America/New_York', '2026-11-01T04:00:00Z');
  expect(repeated.occurrences[0]).toMatchObject({
    utc: '2026-11-01T05:30:00.000Z',
    offset: 'UTC-04:00',
  });
  expect(repeated.occurrences[1]).toMatchObject({
    utc: '2026-11-01T06:30:00.000Z',
    offset: 'UTC-05:00',
  });
});

it('identifies unsupported syntax, a bad field, a bad zone and an empty horizon', () => {
  expect(explainCron('', 'UTC', after)).toMatchObject({ ok: false, error: 'empty' });
  expect(explainCron('@daily', 'UTC', after)).toMatchObject({ ok: false, error: 'macro' });
  expect(explainCron('0 9 * * MON', 'UTC', after)).toMatchObject({ ok: false, error: 'name' });
  expect(explainCron('0 0 9 * * *', 'UTC', after)).toMatchObject({ ok: false, error: 'seconds' });
  expect(explainCron('* * * *', 'UTC', after)).toMatchObject({ ok: false, error: 'fields' });
  expect(explainCron('60 0 * * *', 'UTC', after)).toMatchObject({
    ok: false,
    error: 'field',
    field: 'minute',
  });
  expect(explainCron('0 0 * 13 *', 'UTC', after)).toMatchObject({
    ok: false,
    error: 'field',
    field: 'month',
  });
  expect(explainCron('0 0 * * *', 'Mars/Base', after)).toMatchObject({ ok: false, error: 'zone' });
  expect(explainCron('0 0 * * *', 'UTC', 'tomorrow')).toMatchObject({
    ok: false,
    error: 'instant',
  });
  expect(explainCron('0 0 31 2 *', 'UTC', after)).toMatchObject({ ok: false, error: 'horizon' });
  expect(explainCron('*'.repeat(201), 'UTC', after)).toMatchObject({
    ok: false,
    error: 'too-long',
  });
});

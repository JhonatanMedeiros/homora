import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TABLE,
  moveColumn,
  nextSort,
  parseTablePreferences,
  sortRows,
  type TableValues,
} from './table-model';

const row = (id: number, name: string, extra: Partial<TableValues> = {}): TableValues => ({
  id,
  name,
  group: 'Lab',
  view: { state: 'available', blocked: false },
  latency: 10,
  uptime: 100,
  lastCheck: 1,
  ...extra,
});
const compare = (a: string, b: string) => a.localeCompare(b, 'en');
const names = (rows: TableValues[]) => rows.map((item) => `${item.name}${item.id}`);
const byLatency = (rows: TableValues[], direction: 'ascending' | 'descending') =>
  names(sortRows(rows, { column: 'latency', direction }, compare));

describe('table sorting', () => {
  const rows = [
    row(3, 'b', { latency: 50 }),
    row(2, 'a', { latency: null }),
    row(1, 'b', { latency: 50 }),
    row(4, 'c', { latency: 5 }),
  ];

  it('keeps the saved order without a sort', () => {
    expect(names(sortRows(rows, null, compare))).toEqual(['b3', 'a2', 'b1', 'c4']);
  });

  it('settles ties by name and id, and keeps missing values last both ways', () => {
    expect(byLatency(rows, 'ascending')).toEqual(['c4', 'b1', 'b3', 'a2']);
    expect(byLatency(rows, 'descending')).toEqual(['b1', 'b3', 'c4', 'a2']);
  });

  it('puts problems first by state', () => {
    const states = [
      row(1, 'ok'),
      row(2, 'maintenance', { view: { state: 'maintenance', blocked: false } }),
      row(3, 'waiting', { view: { state: 'unknown', blocked: false } }),
      row(4, 'blocked', { view: { state: 'unknown', blocked: true } }),
      row(5, 'slow', { view: { state: 'degraded', blocked: false, degraded: true } }),
      row(6, 'down', { view: { state: 'unavailable', blocked: false } }),
    ];
    const sorted = sortRows(states, { column: 'state', direction: 'ascending' }, compare);
    expect(sorted.map((item) => item.name)).toEqual([
      'down',
      'slow',
      'blocked',
      'waiting',
      'maintenance',
      'ok',
    ]);
  });

  it('cycles ascending, descending and back', () => {
    const first = nextSort(null, 'name');
    const second = nextSort(first, 'name');
    expect([first?.direction, second?.direction, nextSort(second, 'name')]).toEqual([
      'ascending',
      'descending',
      null,
    ]);
    expect(nextSort(second, 'uptime')).toEqual({ column: 'uptime', direction: 'ascending' });
  });
});

describe('table preferences', () => {
  it('restores what was saved and ignores what it does not know', () => {
    expect(
      parseTablePreferences(
        JSON.stringify({
          order: ['uptime', 'secrets', 'group', 'uptime'],
          hidden: ['latency', 'name'],
          sort: { column: 'uptime', direction: 'descending' },
        }),
      ),
    ).toEqual({
      order: ['uptime', 'group', 'latency', 'lastCheck'],
      hidden: ['latency'],
      sort: { column: 'uptime', direction: 'descending' },
    });
  });

  it.each([null, 'not json', '7', '{"sort":{"column":"x","direction":"up"}}'])(
    'falls back to the defaults for %s',
    (text) => {
      expect(parseTablePreferences(text)).toEqual(DEFAULT_TABLE);
    },
  );

  it('moves a column within bounds', () => {
    const order = DEFAULT_TABLE.order;
    expect(moveColumn(order, 'latency', -1)).toEqual(['latency', 'group', 'uptime', 'lastCheck']);
    expect(moveColumn(order, 'group', -1)).toEqual(order);
  });
});

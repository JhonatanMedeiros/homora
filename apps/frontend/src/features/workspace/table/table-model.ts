import type { StatusView } from '@/lib/status-text';

/** The columns a person may hide and reorder; name and state always lead. */
export const OPTIONAL_COLUMNS = ['group', 'latency', 'uptime', 'lastCheck'] as const;
export type OptionalColumn = (typeof OPTIONAL_COLUMNS)[number];
export type Column = 'name' | 'state' | OptionalColumn;
export type Sort = { column: Column; direction: 'ascending' | 'descending' };
export type TablePreferences = {
  order: OptionalColumn[];
  hidden: OptionalColumn[];
  /** Null keeps the saved order of groups and cards. */
  sort: Sort | null;
};

export const DEFAULT_TABLE: TablePreferences = {
  order: [...OPTIONAL_COLUMNS],
  hidden: [],
  sort: null,
};

const isOptional = (value: unknown): value is OptionalColumn =>
  OPTIONAL_COLUMNS.some((column) => column === value);
const isColumn = (value: unknown): value is Column =>
  value === 'name' || value === 'state' || isOptional(value);

const columnList = (value: unknown) =>
  Array.isArray(value) ? [...new Set(value.filter((item) => isOptional(item)))] : [];

/** Reads what this browser saved; anything unknown is dropped and new columns are appended. */
export function parseTablePreferences(text: string | null): TablePreferences {
  let raw: unknown;
  try {
    raw = JSON.parse(text ?? 'null');
  } catch {
    return DEFAULT_TABLE;
  }
  if (typeof raw !== 'object' || raw === null) return DEFAULT_TABLE;
  const { order, hidden, sort } = raw as Record<string, unknown>;
  const known = columnList(order);
  const { column, direction } = (sort ?? {}) as Record<string, unknown>;
  return {
    order: [...known, ...OPTIONAL_COLUMNS.filter((item) => !known.includes(item))],
    hidden: columnList(hidden),
    sort:
      isColumn(column) && (direction === 'ascending' || direction === 'descending')
        ? { column, direction }
        : null,
  };
}

export type TableValues = {
  id: number;
  name: string;
  group: string;
  view: Pick<StatusView, 'state' | 'blocked' | 'degraded'>;
  latency: number | null;
  uptime: number | null;
  lastCheck: number | null;
};

/** Ascending order starts with what needs a look and ends with what is well. */
export function stateRank({ state, blocked, degraded }: TableValues['view']) {
  if (state === 'unavailable') return 0;
  if (degraded || state === 'degraded') return 1;
  if (blocked) return 2;
  if (state === 'unknown') return 3;
  if (state === 'maintenance') return 4;
  return 5;
}

const sortValue = (row: TableValues, column: Column): string | number | null =>
  column === 'name' || column === 'group'
    ? row[column]
    : column === 'state'
      ? stateRank(row.view)
      : row[column];

/**
 * Sorts a copy. Rows without a value stay at the end in either direction, and ties are settled by
 * name and then id, so a refresh never shuffles equal rows.
 */
export function sortRows<T extends TableValues>(
  rows: readonly T[],
  sort: Sort | null,
  compareText: (a: string, b: string) => number,
): T[] {
  if (!sort) return [...rows];
  const sign = sort.direction === 'ascending' ? 1 : -1;
  const tie = (a: T, b: T) => compareText(a.name, b.name) || a.id - b.id;
  return [...rows].sort((a, b) => {
    const [x, y] = [sortValue(a, sort.column), sortValue(b, sort.column)];
    if (x === null || y === null) return (x === null ? 1 : 0) - (y === null ? 1 : 0) || tie(a, b);
    const order =
      typeof x === 'string' && typeof y === 'string'
        ? compareText(x, y)
        : (x as number) - (y as number);
    return order * sign || tie(a, b);
  });
}

/** A header click goes ascending, then descending, then back to the saved order. */
export function nextSort(sort: Sort | null, column: Column): Sort | null {
  if (sort?.column !== column) return { column, direction: 'ascending' };
  return sort.direction === 'ascending' ? { column, direction: 'descending' } : null;
}

export function moveColumn(order: readonly OptionalColumn[], column: OptionalColumn, by: -1 | 1) {
  const from = order.indexOf(column);
  const to = from + by;
  if (from < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, column);
  return next;
}

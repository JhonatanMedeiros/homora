import type { capacity, ResponseOf } from '@homora/contracts';
import type { LightState } from '@/lib/services';
import { getLocale, t } from '@/i18n/index';

export type Series = ResponseOf<typeof capacity.list>['series'][number];

export const metricLabel = (metric: Series['metric']) =>
  t(metric === 'cpu' ? 'capacity.cpu' : metric === 'memory' ? 'capacity.memory' : 'capacity.disk');

export const usageOf = (item: Series) =>
  item.last && item.last.total > 0 ? (item.last.used / item.last.total) * 100 : null;

export const percent = (value: number | null) =>
  value === null
    ? '—'
    : `${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(value)}%`;

/** Old or missing data outranks the last severity, which stays only as context. */
export function stateOf(item: Series, error = false): LightState {
  if (error || item.freshness !== 'fresh') return 'unknown';
  if (item.severity === 'critical') return 'unavailable';
  if (item.severity === 'attention') return 'degraded';
  return item.severity === 'normal' ? 'available' : 'unknown';
}

export function labelOf(item: Series, error = false) {
  if (error || item.freshness === 'stale') return t('capacity.stale');
  if (item.freshness === 'unavailable') return t('capacity.unavailable');
  if (item.severity === 'critical') return t('capacity.critical');
  if (item.severity === 'attention') return t('capacity.attention');
  return item.severity === 'normal' ? t('capacity.normal') : t('capacity.noRule');
}

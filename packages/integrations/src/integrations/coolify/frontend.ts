import { definePresentation, type WidgetStat } from '../../frontend.js';

type Key =
  | 'resources.stat.total'
  | 'resources.stat.running'
  | 'resources.stat.degraded'
  | 'resources.stat.stopped'
  | 'resources.stat.unknown';

export function parseSummary(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const keys = ['total', 'running', 'degraded', 'stopped', 'unknown'] as const;
  if (
    !keys.every(
      (key) =>
        typeof input[key] === 'number' &&
        Number.isSafeInteger(input[key]) &&
        (input[key] as number) >= 0,
    )
  )
    return null;
  return Object.fromEntries(keys.map((key) => [key, input[key]])) as Record<
    (typeof keys)[number],
    number
  >;
}

export function createCoolifyPresentation(t: (key: Key) => string) {
  function stats(value: unknown): WidgetStat[] | null {
    const summary = parseSummary(value);
    if (!summary) return null;
    const figures: WidgetStat[] = [
      { field: 'total', label: t('resources.stat.total'), value: String(summary.total) },
      { field: 'running', label: t('resources.stat.running'), value: String(summary.running) },
    ];
    if (summary.degraded > 0)
      figures.push({
        field: 'degraded',
        label: t('resources.stat.degraded'),
        value: String(summary.degraded),
      });
    if (summary.stopped > 0)
      figures.push({
        field: 'stopped',
        label: t('resources.stat.stopped'),
        value: String(summary.stopped),
      });
    if (summary.unknown > 0)
      figures.push({
        field: 'unknown',
        label: t('resources.stat.unknown'),
        value: String(summary.unknown),
      });
    return figures;
  }

  return definePresentation({ stats, placeholderCount: 5 });
}

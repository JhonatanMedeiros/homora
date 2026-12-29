import { definePresentation, type WidgetStat } from '../../frontend.js';
import { parseSummary, type SystemState } from './contracts.js';

const cardStates: readonly SystemState[] = ['up', 'down', 'paused', 'pending', 'stale'];

/** Counts only. Per-system rows belong on the page widget, not on a service card. */
export function createBeszelPresentation(t: (key: string) => string) {
  return definePresentation({
    placeholderCount: cardStates.length,
    stats(value): WidgetStat[] | null {
      const data = parseSummary(value);
      if (!data) return null;
      const stats = cardStates.map((state): WidgetStat => ({
        field: state,
        label: t(`beszel.${state}`),
        value: String(data.counts[state]),
      }));
      if (data.counts.unknown > 0)
        stats.push({
          field: 'unknown',
          label: t('beszel.unknown'),
          value: String(data.counts.unknown),
        });
      return stats;
    },
  });
}

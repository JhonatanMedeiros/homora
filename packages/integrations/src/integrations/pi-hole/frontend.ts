import { definePresentation, type NumberFormat } from '../../frontend.js';
import { parseBlocking, parseSummary } from './contracts.js';

export function createPiHolePresentation(t: (key: string) => string, format: NumberFormat) {
  return definePresentation({
    placeholderCount: 5,
    stats(value) {
      try {
        const data = parseSummary(
          value && typeof value === 'object'
            ? {
                queries: {
                  total: (value as Record<string, unknown>).queries,
                  blocked: (value as Record<string, unknown>).blocked,
                  percent_blocked: (value as Record<string, unknown>).percent,
                },
                gravity: { domains_being_blocked: (value as Record<string, unknown>).domains },
              }
            : null,
        );
        return [
          { field: 'queries', label: t('pihole.queries'), value: String(data.queries) },
          { field: 'blocked', label: t('pihole.blocked'), value: String(data.blocked) },
          {
            field: 'percent',
            label: t('pihole.percent'),
            value: format.number(data.percent / 100, {
              style: 'percent',
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
          },
          { field: 'domains', label: t('pihole.domains'), value: String(data.domains) },
          {
            field: 'protection',
            label: t('pihole.protection'),
            value: t(`pihole.${parseBlocking(value)}`),
          },
        ];
      } catch {
        return null;
      }
    },
  });
}

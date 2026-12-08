import { formatNumber } from '@/i18n';

export const pct = (value: number) => formatNumber(value, { maximumFractionDigits: 2 });

/** Mean availability of the entries that have history, to two decimals. */
export function averageUptime(
  entries: { id: number }[],
  uptime: Record<number, { uptimePct: number | null }>,
): number | null {
  const values = entries
    .map((entry) => uptime[entry.id]?.uptimePct)
    .filter((value): value is number => typeof value === 'number');
  return values.length > 0
    ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
    : null;
}

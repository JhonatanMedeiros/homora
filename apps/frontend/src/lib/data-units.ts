/** Amounts of data and transfer rates as people read them, in decimal units. */
import { formatNumber } from '@/i18n';

const UNITS = ['kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const;

export function formatBytes(bytes: number) {
  if (bytes < 1000) return `${formatNumber(bytes)} B`;
  const step = Math.min(UNITS.length, Math.floor(Math.log10(bytes) / 3));
  return formatNumber(bytes / 1000 ** step, {
    style: 'unit',
    unit: UNITS[step - 1],
    maximumFractionDigits: 1,
  });
}

export function formatMbps(bitsPerSecond: number) {
  const value = bitsPerSecond / 1_000_000;
  // Something moved: rounding must not turn it into the zero that means nothing did.
  if (value > 0 && value < 0.01) return `< ${formatNumber(0.01)} Mbps`;
  return `${formatNumber(value, { maximumFractionDigits: 2 })} Mbps`;
}

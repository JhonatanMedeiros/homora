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

/**
 * A number with at most `digits` decimals. Something measured below the smallest of them is said to
 * be under it: rounding must not turn it into the zero that means nothing moved.
 */
export function formatMeasured(value: number, digits: number) {
  const least = 10 ** -digits;
  const options = { maximumFractionDigits: digits };
  if (value > 0 && value < least) return `<${formatNumber(least, options)}`;
  return formatNumber(value, options);
}

/** A rate without its unit, for a column that names it in its heading. */
export const mbpsValue = (bitsPerSecond: number) => formatMeasured(bitsPerSecond / 1_000_000, 2);

export const formatMbps = (bitsPerSecond: number) => `${mbpsValue(bitsPerSecond)} Mbps`;

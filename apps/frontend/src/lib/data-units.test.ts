import { afterEach, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { formatMbps, mbpsValue } from './data-units';

afterEach(() => setLocale('en'));

it.each([
  ['en', '<0.01', '0.01', '1.5'],
  ['pt-BR', '<0,01', '0,01', '1,5'],
] as const)(
  'keeps the zero for a measured zero and says when a rate is under it, in %s',
  (locale, under, least, more) => {
    setLocale(locale);
    expect(mbpsValue(0)).toBe('0');
    // 4 kbps would round to 0, and 7 kbps up to the smallest figure shown.
    expect(mbpsValue(4_000)).toBe(under);
    expect(mbpsValue(7_000)).toBe(under);
    expect(mbpsValue(10_000)).toBe(least);
    expect(formatMbps(1)).toBe(`${under} Mbps`);
    expect(formatMbps(1_500_000)).toBe(`${more} Mbps`);
  },
);

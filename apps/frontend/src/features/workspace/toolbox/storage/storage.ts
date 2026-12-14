/** Decimal and binary storage units. `B` belongs to both systems. */
export const storageUnitIds = [
  'B',
  'kB',
  'MB',
  'GB',
  'TB',
  'PB',
  'KiB',
  'MiB',
  'GiB',
  'TiB',
  'PiB',
] as const;
export type StorageUnitId = (typeof storageUnitIds)[number];

const UNIT_FACTOR: Record<StorageUnitId, bigint> = {
  B: 1n,
  kB: 1000n,
  MB: 1000n ** 2n,
  GB: 1000n ** 3n,
  TB: 1000n ** 4n,
  PB: 1000n ** 5n,
  KiB: 1024n,
  MiB: 1024n ** 2n,
  GiB: 1024n ** 3n,
  TiB: 1024n ** 4n,
  PiB: 1024n ** 5n,
};

/** A quantity at or above this many bytes is refused. */
const BYTE_LIMIT = 10n ** 30n;
const DIGIT_LIMIT = 40;

export type StorageError = 'empty' | 'invalid' | 'ambiguous' | 'negative' | 'large' | 'unit';

export type StorageEquivalent = {
  unit: StorageUnitId;
  /** False when `text` is rounded to three decimal places or is only an upper bound. */
  exact: boolean;
  text: string;
};

export type StorageFacts = {
  /** Whole bytes, without grouping. Null when the quantity is a fraction of a byte. */
  exactDigits: string | null;
  /** Exact bytes as digits, a decimal or a reduced fraction. */
  exactText: string;
  fractional: boolean;
  equivalents: StorageEquivalent[];
};

export type StorageExplanation =
  | { ok: false; error: StorageError }
  | { ok: true; facts: StorageFacts };

export function isStorageUnit(value: string): value is StorageUnitId {
  return (storageUnitIds as readonly string[]).includes(value);
}

/**
 * Convert a nonnegative decimal quantity. `1.000` and `1,000` are rejected in both languages:
 * one separator and exactly three digits can be read either way.
 */
export function explainStorage(
  quantity: string,
  unit: string,
  locale: 'en' | 'pt-BR',
): StorageExplanation {
  if (!isStorageUnit(unit)) return { ok: false, error: 'unit' };
  const parsed = parseDecimal(quantity, locale);
  if (!parsed.ok) return parsed;
  const factor = UNIT_FACTOR[unit];
  const reduced = reduce(parsed.numerator * factor, 10n ** BigInt(parsed.scale));
  if (reduced.numerator / reduced.denominator >= BYTE_LIMIT) return { ok: false, error: 'large' };
  const fractional = reduced.denominator !== 1n;
  const exactText = fractional
    ? (terminatingDecimal(reduced) ?? fractionText(reduced))
    : reduced.numerator.toString(10);
  return {
    ok: true,
    facts: {
      exactDigits: fractional ? null : exactText,
      exactText,
      fractional,
      equivalents: storageUnitIds.map((id) => equivalent(reduced, UNIT_FACTOR[id], id)),
    },
  };
}

type Decimal = { ok: true; numerator: bigint; scale: number } | { ok: false; error: StorageError };

function parseDecimal(quantity: string, locale: 'en' | 'pt-BR'): Decimal {
  const text = quantity.trim();
  if (text.length === 0) return { ok: false, error: 'empty' };
  if (text.startsWith('-')) return { ok: false, error: 'negative' };
  if (text.length > DIGIT_LIMIT + 15 || !/^\d[\d.,]*$/u.test(text))
    return { ok: false, error: 'invalid' };
  if (isAmbiguous(text)) return { ok: false, error: 'ambiguous' };
  const decimalSep = locale === 'pt-BR' ? ',' : '.';
  const groupSep = locale === 'pt-BR' ? '.' : ',';
  const decimalCount = occurrences(text, decimalSep);
  if (decimalCount > 1 || occurrences(text, groupSep) + decimalCount !== separatorCount(text))
    return { ok: false, error: 'invalid' };
  const split = decimalCount === 1 ? text.split(decimalSep) : [text, ''];
  const fraction = split[1] ?? '';
  if (fraction.length > DIGIT_LIMIT || !/^\d*$/u.test(fraction))
    return { ok: false, error: 'invalid' };
  const groups = (split[0] ?? '').split(groupSep);
  const grouped =
    groups.length > 1 &&
    (!/^\d{1,3}$/u.test(groups[0] ?? '') ||
      groups.slice(1).some((group) => !/^\d{3}$/u.test(group)));
  if (groups.some((group) => !/^\d+$/u.test(group)) || grouped)
    return { ok: false, error: 'invalid' };
  const integer = groups.join('');
  if (integer.length > 1 && integer.startsWith('0')) return { ok: false, error: 'invalid' };
  if (integer.length + fraction.length > DIGIT_LIMIT) return { ok: false, error: 'large' };
  return { ok: true, numerator: BigInt(`${integer}${fraction}`), scale: fraction.length };
}

/** One separator, one to three digits before it and exactly three after it. */
function isAmbiguous(text: string): boolean {
  const parts = text.split(/[.,]/u);
  return parts.length === 2 && /^\d{1,3}$/u.test(parts[0] ?? '') && /^\d{3}$/u.test(parts[1] ?? '');
}

function occurrences(text: string, separator: string): number {
  let count = 0;
  for (const char of text) if (char === separator) count += 1;
  return count;
}

function separatorCount(text: string): number {
  let count = 0;
  for (const char of text) if (char === '.' || char === ',') count += 1;
  return count;
}

function reduce(
  numerator: bigint,
  denominator: bigint,
): { numerator: bigint; denominator: bigint } {
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

function gcd(left: bigint, right: bigint): bigint {
  let a = left;
  let b = right;
  while (b !== 0n) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a;
}

function fractionText(value: { numerator: bigint; denominator: bigint }): string {
  return `${value.numerator.toString(10)}/${value.denominator.toString(10)}`;
}

/** A decimal expansion when the reduced denominator has no prime factor other than 2 or 5. */
function terminatingDecimal(value: { numerator: bigint; denominator: bigint }): string | null {
  let numerator = value.numerator;
  let denominator = value.denominator;
  let scale = 0;
  while (denominator % 2n === 0n) {
    denominator /= 2n;
    numerator *= 5n;
    scale += 1;
  }
  while (denominator % 5n === 0n) {
    denominator /= 5n;
    numerator *= 2n;
    scale += 1;
  }
  if (denominator !== 1n) return null;
  const digits = numerator.toString(10).padStart(scale + 1, '0');
  if (scale === 0) return digits;
  const cut = digits.length - scale;
  return `${digits.slice(0, cut)}.${digits.slice(cut).replace(/0+$/u, '')}`;
}

function equivalent(
  bytes: { numerator: bigint; denominator: bigint },
  factor: bigint,
  unit: StorageUnitId,
): StorageEquivalent {
  const denominator = bytes.denominator * factor;
  const whole = bytes.numerator / denominator;
  const remainder = bytes.numerator % denominator;
  if (remainder === 0n) return { unit, exact: true, text: whole.toString(10) };
  const thousandths = (remainder * 1000n) / denominator;
  const exact = (remainder * 1000n) % denominator === 0n;
  if (exact) return { unit, exact: true, text: withDecimals(whole, thousandths, true) };
  let rounded = (remainder * 1000n + denominator / 2n) / denominator;
  let carried = whole;
  if (rounded >= 1000n) {
    carried += 1n;
    rounded = 0n;
  }
  if (carried === 0n && rounded === 0n) return { unit, exact: false, text: '< 0.001' };
  return { unit, exact: false, text: withDecimals(carried, rounded, false) };
}

function withDecimals(whole: bigint, thousandths: bigint, trim: boolean): string {
  if (thousandths === 0n) return whole.toString(10);
  const digits = thousandths.toString(10).padStart(3, '0');
  return `${whole.toString(10)}.${trim ? digits.replace(/0+$/u, '') : digits}`;
}

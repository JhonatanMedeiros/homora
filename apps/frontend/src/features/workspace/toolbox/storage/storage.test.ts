import { expect, it } from 'vitest';
import { explainStorage } from './storage';

function facts(quantity: string, unit: string, locale: 'en' | 'pt-BR' = 'en') {
  const result = explainStorage(quantity, unit, locale);
  if (!result.ok) throw new Error(result.error);
  return result.facts;
}

const equivalent = (
  quantity: string,
  unit: string,
  target: string,
  locale: 'en' | 'pt-BR' = 'en',
) => facts(quantity, unit, locale).equivalents.find((item) => item.unit === target);

it('converts 4 TB to exact decimal bytes and a rounded binary equivalent', () => {
  const result = facts('4', 'TB');
  expect(result.exactDigits).toBe('4000000000000');
  expect(result.fractional).toBe(false);
  expect(equivalent('4', 'TB', 'TB')).toEqual({ unit: 'TB', exact: true, text: '4' });
  expect(equivalent('4', 'TB', 'TiB')).toEqual({ unit: 'TiB', exact: false, text: '3.638' });
});

it('keeps a kibibyte and a kilobyte apart, including zero and fractions of a byte', () => {
  expect(facts('1', 'KiB').exactDigits).toBe('1024');
  expect(facts('1', 'kB').exactDigits).toBe('1000');
  expect(equivalent('1', 'KiB', 'kB')).toEqual({ unit: 'kB', exact: true, text: '1.024' });
  expect(facts('0', 'PB').exactDigits).toBe('0');
  expect(facts('0.5', 'kB').exactDigits).toBe('500');
  const half = facts('0.5', 'B');
  expect(half.fractional).toBe(true);
  expect(half.exactDigits).toBeNull();
  expect(half.exactText).toBe('0.5');
  expect(facts('0.1', 'KiB')).toMatchObject({ fractional: true, exactText: '102.4' });
});

it('reads each language’s decimal mark and rejects an ambiguous separator', () => {
  expect(facts('1,5', 'kB', 'pt-BR').exactDigits).toBe('1500');
  expect(explainStorage('1.5', 'kB', 'pt-BR')).toEqual({ ok: false, error: 'invalid' });
  expect(facts('1.5', 'kB', 'en').exactDigits).toBe('1500');
  expect(explainStorage('1,5', 'kB', 'en')).toEqual({ ok: false, error: 'invalid' });
  expect(facts('1.000.000', 'B', 'pt-BR').exactDigits).toBe('1000000');
  expect(facts('1,000,000', 'B', 'en').exactDigits).toBe('1000000');
  expect(explainStorage('1.000', 'kB', 'en')).toEqual({ ok: false, error: 'ambiguous' });
  expect(explainStorage('1,000', 'kB', 'pt-BR')).toEqual({ ok: false, error: 'ambiguous' });
  expect(explainStorage('12,500', 'B', 'en')).toEqual({ ok: false, error: 'ambiguous' });
});

it('rejects a negative, an oversized value and a non-integer byte past the safe number range', () => {
  expect(explainStorage('-1', 'B', 'en')).toEqual({ ok: false, error: 'negative' });
  expect(explainStorage('', 'TB', 'pt-BR')).toEqual({ ok: false, error: 'empty' });
  expect(explainStorage('1e3', 'B', 'en')).toEqual({ ok: false, error: 'invalid' });
  expect(explainStorage('00.5', 'B', 'en')).toEqual({ ok: false, error: 'invalid' });
  expect(explainStorage('nope', 'B', 'en')).toEqual({ ok: false, error: 'invalid' });
  expect(explainStorage('4', 'nibble', 'en')).toEqual({ ok: false, error: 'unit' });
  expect(explainStorage(`${'9'.repeat(40)}`, 'PB', 'en')).toEqual({ ok: false, error: 'large' });
  expect(facts('10', 'PB').exactDigits).toBe('10000000000000000');
  expect(facts('0,5', 'B', 'pt-BR').fractional).toBe(true);
});

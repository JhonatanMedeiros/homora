import { afterEach, expect, it, vi } from 'vitest';
import { nameKey, samePageName } from './pages.js';
import { sameLinkTypeName } from './service-links.js';

afterEach(() => {
  vi.restoreAllMocks();
});

/** A host whose default locale is Turkish, where `I` lowercases to a dotless `ı`. */
const turkishHost = () => {
  const lower = String.prototype.toLocaleLowerCase;
  vi.spyOn(String.prototype, 'toLocaleLowerCase').mockImplementation(function (
    this: string,
    locales?: Intl.LocalesArgument,
  ) {
    return lower.call(this, locales ?? 'tr');
  });
};

it('folds case the same way on every host, because the database index folds ASCII only', () => {
  turkishHost();
  expect(nameKey('ISTANBUL')).toBe('istanbul');
  expect(samePageName('Lab', 'LAB')).toBe(true);
});

it('treats link type names as the same across case and accent composition', () => {
  expect(sameLinkTypeName('Área', 'área')).toBe(true);
  expect(sameLinkTypeName('\u00C1rea', 'A\u0301rea')).toBe(true);
  expect(sameLinkTypeName('Área', 'Areas')).toBe(false);
});

it('compares link type names without the host locale', () => {
  turkishHost();
  expect(sameLinkTypeName('ISLAND', 'island')).toBe(true);
});

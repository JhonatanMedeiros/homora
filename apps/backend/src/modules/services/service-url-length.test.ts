import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createServiceConfiguration } from './service-configuration.js';

const base = 'http://127.0.0.1/';
const withLength = (length: number) => base + 'x'.repeat(length - base.length);

it.each([2047, 2048])(
  'a canonical address of %i characters is accepted and can be renamed',
  (length) => {
    const database = createDatabase(':memory:');
    try {
      const target = createServiceConfiguration(getSqliteHandle(database.db));
      const input = { name: 'A', url: withLength(length), category: 'Cat', allowPrivate: true };
      const created = target.createService(input);
      // What the API returns can always be sent back with another name.
      expect(
        target.updateService(created.id, { ...input, url: created.url, name: 'B' })?.name,
      ).toBe('B');
    } finally {
      database.close();
    }
  },
);

it('refuses a canonical address of 2049 characters with a specific error', () => {
  const database = createDatabase(':memory:');
  try {
    const target = createServiceConfiguration(getSqliteHandle(database.db));
    const input = { name: 'A', url: withLength(2049), category: 'Cat', allowPrivate: true };
    expect(() => target.createService(input)).toThrow(/2048 characters/);
  } finally {
    database.close();
  }
});

it('counts the encoded form: accents expand and are refused above the limit', () => {
  const database = createDatabase(':memory:');
  try {
    const target = createServiceConfiguration(getSqliteHandle(database.db));
    const input = {
      name: 'A',
      url: `${base}${'á'.repeat(350)}`,
      category: 'Cat',
      allowPrivate: true,
    };
    expect(new URL(input.url).href.length).toBeGreaterThan(2048);
    expect(() => target.createService(input)).toThrow(/2048 characters/);
    expect(() =>
      target.createService({ ...input, url: `${base}${'á'.repeat(335)}` }),
    ).not.toThrow();
  } finally {
    database.close();
  }
});

it('lets a card stored above the limit be renamed, but not moved to another long address', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const target = createServiceConfiguration(sqlite);
    const created = target.createService({
      name: 'A',
      url: base,
      category: 'Cat',
      allowPrivate: true,
    });
    const legacy = `${base}${'%C3%A1'.repeat(350)}`;
    sqlite.prepare('UPDATE services SET url=? WHERE id=?').run(legacy, created.id);
    const renamed = target.updateService(created.id, {
      name: 'Renamed',
      url: legacy,
      category: 'Cat',
      allowPrivate: true,
    });
    expect(renamed?.name).toBe('Renamed');
    expect(() =>
      target.updateService(created.id, { name: 'X', url: `${legacy}1`, category: 'Cat' }),
    ).toThrow(/2048 characters/);
  } finally {
    database.close();
  }
});

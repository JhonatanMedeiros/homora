import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createServiceConfiguration } from '../service-configuration.js';
import { parseTransfer } from './index.js';

const file = (document: object) => parseTransfer(JSON.stringify({ version: 9, ...document }));

it.each([
  ['only a page', { pages: ['Garage'], groups: [] }],
  ['only an empty group', { groups: [{ name: 'Empty', services: [] }] }],
])('a second session that applied %s makes the first preview stale', (_name, document) => {
  const database = createDatabase(':memory:');
  try {
    const target = createServiceConfiguration(getSqliteHandle(database.db));
    const parsed = file(document);
    const { version } = target.previewImport(parsed);
    expect(
      target.applyImport(parsed, { keepPrivate: false, expectedVersion: version }).status,
    ).toBe('applied');
    expect(target.previewImport(parsed).version).toBeGreaterThan(version);
    expect(target.applyImport(parsed, { keepPrivate: false, expectedVersion: version })).toEqual({
      status: 'stale',
    });
  } finally {
    database.close();
  }
});

it('an apply that changes nothing keeps the version', () => {
  const database = createDatabase(':memory:');
  try {
    const target = createServiceConfiguration(getSqliteHandle(database.db));
    const parsed = file({ pages: ['Garage'], groups: [] });
    target.applyImport(parsed, { keepPrivate: false });
    const { version } = target.previewImport(parsed);
    target.applyImport(parsed, { keepPrivate: false, expectedVersion: version });
    expect(target.previewImport(parsed).version).toBe(version);
  } finally {
    database.close();
  }
});

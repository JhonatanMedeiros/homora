import { describe, expect, it } from 'vitest';
import { ConfigurationError, parseChecksFile } from './checks-file.js';

const file = (checks: unknown[], extra: object = {}) =>
  JSON.stringify({ version: 1, checks, ...extra });
const web = { key: 'nas-web', name: 'NAS web', type: 'http', address: 'https://nas.lan' };

describe('checks file', () => {
  it('accepts every field with the probe rules and fills the default interval', () => {
    expect(
      parseChecksFile(
        file([
          { ...web, expectedStatus: '2xx' },
          {
            key: 'health',
            name: ' Health ',
            type: 'keyword',
            address: 'https://nas.lan/health/',
            match: 'ok',
            interval: 120,
          },
          { key: 'db', name: 'Postgres', type: 'postgres', address: 'postgres://10.0.3.4' },
        ]),
      ),
    ).toEqual([
      { ...web, interval: 60, expectedStatus: '2xx', match: null },
      {
        key: 'health',
        name: 'Health',
        type: 'keyword',
        address: 'https://nas.lan/health/',
        interval: 120,
        expectedStatus: null,
        match: 'ok',
      },
      {
        key: 'db',
        name: 'Postgres',
        type: 'postgres',
        address: 'postgres://10.0.3.4',
        interval: 60,
        expectedStatus: null,
        match: null,
      },
    ]);
  });

  it.each([
    ['not json', '{', 'not valid JSON'],
    ['wrong version', JSON.stringify({ version: 2, checks: [] }), '"version": 1'],
    ['extra top-level field', file([], { targets: [] }), 'other than'],
    ['no list', JSON.stringify({ version: 1 }), '"checks" list'],
    ['bad key', file([{ ...web, key: 'NAS web' }]), 'checks[0]: invalid key'],
    ['duplicate key', file([web, web]), 'checks[1] (nas-web): key used twice'],
    ['unknown field', file([{ ...web, allowPrivate: false }]), 'unknown field "allowPrivate"'],
    ['short interval', file([{ ...web, interval: 10 }]), 'checks[0] (nas-web): invalid'],
    ['fractional interval', file([{ ...web, interval: 60.5 }]), 'invalid interval'],
    ['unknown type', file([{ ...web, type: 'smtp' }]), 'invalid type'],
    ['numeric name', file([{ ...web, name: 7 }]), 'invalid name'],
    ['keyword without match', file([{ ...web, type: 'keyword' }]), 'needs a match'],
  ])('refuses %s with a clear message', (_case, text, message) => {
    expect(() => parseChecksFile(text)).toThrow(ConfigurationError);
    expect(() => parseChecksFile(text)).toThrow(message);
  });

  it('never repeats the address or match text in an error', () => {
    const secret = 'https://user:hunter2@nas.lan';
    for (const text of [
      file([{ ...web, address: secret }]),
      file([{ ...web, type: 'keyword', match: 'x'.repeat(201) }]),
    ]) {
      expect(() => parseChecksFile(text)).toThrow(ConfigurationError);
      try {
        parseChecksFile(text);
      } catch (error) {
        expect((error as Error).message).not.toContain('hunter2');
        expect((error as Error).message).not.toContain('xxx');
      }
    }
  });

  it('limits the number of checks and the size of the file', () => {
    const many = Array.from({ length: 101 }, (_, n) => ({ ...web, key: `c${n}` }));
    expect(() => parseChecksFile(file(many))).toThrow('more than 100 checks');
    expect(() => parseChecksFile(' '.repeat(256 * 1024 + 1))).toThrow('256 KiB');
  });
});

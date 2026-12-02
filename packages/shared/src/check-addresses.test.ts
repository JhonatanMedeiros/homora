import { describe, expect, it } from 'vitest';
import { ProbeValidationError, validateProbe } from './probes.js';
import {
  isCheckTarget,
  isCheckUrl,
  parseDatabaseAddress,
  type DatabaseCheckType,
} from './check-addresses.js';
import { ServiceValidationError, validateService } from './services.js';

const serviceCode = (input: Parameters<typeof validateService>[0]) => {
  try {
    validateService(input);
    return 'valid';
  } catch (error) {
    return error instanceof ServiceValidationError ? error.code : 'other';
  }
};

describe('database check addresses', () => {
  it('reads the host and falls back to the protocol port', () => {
    expect(parseDatabaseAddress('postgres://db.lan', 'postgres')).toEqual({
      hostname: 'db.lan',
      port: 5432,
      href: 'postgres://db.lan',
    });
    expect(parseDatabaseAddress('mysql://DB.LAN:3307/', 'mysql')).toEqual({
      hostname: 'db.lan',
      port: 3307,
      href: 'mysql://db.lan:3307',
    });
    expect(parseDatabaseAddress('redis://10.0.0.5', 'redis')?.port).toBe(6379);
    expect(parseDatabaseAddress('redis://[fd00::5]:6380', 'redis')).toMatchObject({
      hostname: '[fd00::5]',
      port: 6380,
    });
    // `http:` would drop port 80; a database address keeps it.
    expect(parseDatabaseAddress('redis://cache.lan:80', 'redis')?.port).toBe(80);
  });

  it('accepts each scheme only with its own type', () => {
    expect(isCheckUrl('postgres://db.lan:5432', 'postgres')).toBe(true);
    expect(isCheckUrl('postgres://db.lan:5432', 'mysql')).toBe(false);
    expect(isCheckUrl('postgres://db.lan:5432', 'tcp')).toBe(false);
    expect(isCheckUrl('postgres://db.lan:5432', 'http')).toBe(false);
    expect(isCheckUrl('http://db.lan:5432', 'postgres')).toBe(false);
    expect(isCheckUrl('http://db.lan:5432', 'tcp')).toBe(true);
    expect(isCheckUrl('redis://cache.lan')).toBe(true);
    expect(isCheckUrl('ftp://cache.lan')).toBe(false);
  });
});

describe('database check addresses that are refused', () => {
  it.each<[string, DatabaseCheckType]>([
    ['postgres://user@db.lan', 'postgres'],
    ['postgres://user:secret@db.lan:5432', 'postgres'],
    ['postgres://db.lan:5432/app', 'postgres'],
    ['mysql://db.lan?ssl=true', 'mysql'],
    ['redis://cache.lan#x', 'redis'],
    ['redis://cache.lan:0', 'redis'],
    ['redis://cache.lan:70000', 'redis'],
    ['redis://', 'redis'],
    ['redis://cache lan', 'redis'],
    ['redis:cache.lan', 'redis'],
  ])('rejects %s', (address, type) => {
    expect(parseDatabaseAddress(address, type)).toBeNull();
  });

  it('pairs the type with its address', () => {
    expect(isCheckTarget('postgres', null)).toBe(false);
    expect(isCheckTarget('postgres', 'postgres://db.lan')).toBe(true);
    expect(isCheckTarget('http', null)).toBe(true);
    expect(isCheckTarget('http', 'redis://cache.lan')).toBe(false);
  });
});

describe('services and probes with database checks', () => {
  const service = {
    name: 'Database',
    url: 'http://pgadmin.lan',
    category: 'Data',
    description: '',
  };

  it('stores one spelling of the address and rejects a mismatched pair', () => {
    expect(
      validateService({ ...service, checkType: 'postgres', checkUrl: 'postgres://DB.lan/' })
        .checkUrl,
    ).toBe('postgres://db.lan');
    expect(serviceCode({ ...service, checkType: 'http', checkUrl: 'postgres://db.lan' })).toBe(
      'invalid-url',
    );
    expect(serviceCode({ ...service, checkType: 'redis', checkUrl: 'http://cache.lan' })).toBe(
      'invalid-url',
    );
    expect(serviceCode({ ...service, checkType: 'mysql', checkUrl: null })).toBe('invalid-url');
    expect(
      serviceCode({ ...service, checkType: 'mysql', checkUrl: 'mysql://root:pw@db.lan' }),
    ).toBe('invalid-url');
  });

  it('validates a probe address against its type', () => {
    expect(
      validateProbe({ name: 'Cache', address: 'redis://Cache.lan:6379', checkType: 'redis' })
        .address,
    ).toBe('redis://cache.lan:6379');
    for (const [address, checkType] of [
      ['redis://cache.lan', 'tcp'],
      ['http://cache.lan:6379', 'redis'],
      ['postgres://db.lan', 'mysql'],
      ['postgres://user@db.lan', 'postgres'],
    ] as const)
      expect(() => validateProbe({ name: 'x', address, checkType })).toThrow(ProbeValidationError);
  });
});

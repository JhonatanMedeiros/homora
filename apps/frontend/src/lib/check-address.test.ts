import { describe, expect, it } from 'vitest';
import { addressForCheckType, checkAddressPattern } from './check-address';

describe('addressForCheckType', () => {
  it('suggests the scheme and default port of a database check on the same host', () => {
    expect(addressForCheckType('postgres', null, 'https://pgadmin.lan/login')).toBe(
      'postgres://pgadmin.lan:5432',
    );
    expect(addressForCheckType('redis', 'http://cache.lan:8080/health')).toBe(
      'redis://cache.lan:6379',
    );
    expect(addressForCheckType('mysql', 'postgres://db.lan:5432')).toBe('mysql://db.lan:3306');
    expect(addressForCheckType('mysql', 'mysql://db.lan:3307')).toBe('mysql://db.lan:3307');
    expect(addressForCheckType('redis', null)).toBe('redis://');
  });

  it('turns a database address back into HTTP and keeps the others', () => {
    expect(addressForCheckType('tcp', 'postgres://db.lan:5433')).toBe('http://db.lan:5433');
    expect(addressForCheckType('ping', 'redis://cache.lan')).toBe('http://cache.lan');
    expect(addressForCheckType('http', 'https://a.lan/health')).toBe('https://a.lan/health');
    expect(addressForCheckType('http', null)).toBeNull();
  });
});

/** How a browser applies the `pattern` attribute. */
const matches = (type: Parameters<typeof checkAddressPattern>[0], value: string) =>
  new RegExp(`^(?:${checkAddressPattern(type)})$`, 'v').test(value);

describe('checkAddressPattern', () => {
  it('asks for the scheme of the type', () => {
    expect(matches('postgres', 'postgres://db.lan:5432')).toBe(true);
    expect(matches('postgres', 'postgres://user@db.lan')).toBe(false);
    expect(matches('postgres', 'mysql://db.lan')).toBe(false);
    expect(matches('http', 'https://a.lan/health')).toBe(true);
    expect(matches('http', 'redis://a.lan')).toBe(false);
  });
});

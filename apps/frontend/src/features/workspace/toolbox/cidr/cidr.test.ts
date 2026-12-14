import { expect, it } from 'vitest';
import { explainCidr } from './cidr';

function facts(input: string, member = '') {
  const result = explainCidr(input, member);
  if (!result.ok) throw new Error(result.error);
  return result;
}

it('explains the documented IPv4 network without reserving addresses', () => {
  const result = facts('192.0.2.64/26', '192.0.2.127');
  expect(result.facts).toEqual({
    family: 'ipv4',
    network: '192.0.2.64/26',
    prefix: 26,
    first: '192.0.2.64',
    last: '192.0.2.127',
    count: '64',
    netmask: '255.255.255.192',
    broadcast: '192.0.2.127',
  });
  expect(result.member).toEqual({ address: '192.0.2.127', inside: true });
  const outside = facts('192.0.2.64/26', '192.0.2.128');
  expect(outside.member).toEqual({ address: '192.0.2.128', inside: false });
});

it('masks host bits and accepts the whole IPv4 space', () => {
  expect(facts('192.0.2.70/26').facts.network).toBe('192.0.2.64/26');
  expect(facts('0.0.0.0/0').facts).toMatchObject({
    first: '0.0.0.0',
    last: '255.255.255.255',
    count: '4294967296',
    netmask: '0.0.0.0',
    broadcast: '255.255.255.255',
  });
  expect(facts('192.0.2.0/31').facts).toMatchObject({
    first: '192.0.2.0',
    last: '192.0.2.1',
    count: '2',
    broadcast: null,
  });
  expect(facts('192.0.2.1/32').facts).toMatchObject({
    first: '192.0.2.1',
    last: '192.0.2.1',
    count: '1',
    netmask: '255.255.255.255',
    broadcast: null,
  });
});

it('explains compressed IPv6, including the full address space', () => {
  expect(facts('2001:DB8::/32').facts).toMatchObject({
    family: 'ipv6',
    network: '2001:db8::/32',
    first: '2001:db8::',
    last: '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff',
    count: '79228162514264337593543950336',
    netmask: null,
    broadcast: null,
  });
  expect(facts('::1/128').facts).toMatchObject({ first: '::1', last: '::1', count: '1' });
  expect(facts('::/127').facts).toMatchObject({ first: '::', last: '::1', count: '2' });
  expect(facts('::/0').facts.count).toBe('340282366920938463463374607431768211456');
  expect(facts('2001:0:0:1:0:0:0:1/128').facts.first).toBe('2001:0:0:1::1');
  expect(facts('::ffff:192.0.2.1/128').facts.first).toBe('::ffff:c000:201');
});

it('names malformed input, a prefix past the family, and a mixed-family address', () => {
  expect(explainCidr('')).toEqual({ ok: false, error: 'empty' });
  expect(explainCidr('   ')).toEqual({ ok: false, error: 'empty' });
  expect(explainCidr('192.0.2.1')).toEqual({ ok: false, error: 'malformed' });
  expect(explainCidr('192.0.2.01/24')).toEqual({ ok: false, error: 'malformed' });
  expect(explainCidr('192.0.2.1/026')).toEqual({ ok: false, error: 'malformed' });
  expect(explainCidr('not-a-network')).toEqual({ ok: false, error: 'malformed' });
  expect(explainCidr(`${'1'.repeat(201)}`)).toEqual({ ok: false, error: 'too-long' });
  expect(explainCidr('192.0.2.1/33')).toEqual({ ok: false, error: 'prefix' });
  expect(explainCidr('::/129')).toEqual({ ok: false, error: 'prefix' });
  const mixed = facts('192.0.2.64/26', '2001:db8::1');
  expect(mixed.facts.count).toBe('64');
  expect(mixed.member).toEqual({ error: 'family' });
  expect(facts('192.0.2.64/26', '192.0.2.256').member).toEqual({ error: 'malformed' });
  expect(facts('192.0.2.64/26').member).toBeNull();
});

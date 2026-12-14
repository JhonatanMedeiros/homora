/** Largest accepted network or address text, including the prefix. */
export const CIDR_INPUT_MAX = 200;

export type CidrFailure = 'empty' | 'too-long' | 'malformed' | 'prefix';
export type MemberFailure = 'malformed' | 'family';

export type CidrFacts = {
  family: 'ipv4' | 'ipv6';
  network: string;
  prefix: number;
  first: string;
  last: string;
  /** Exact address count, as a decimal integer. Never derived by listing addresses. */
  count: string;
  netmask: string | null;
  /** Present only for IPv4 prefixes of 30 or shorter. /31 and /32 have none. */
  broadcast: string | null;
};

export type CidrMember = { address: string; inside: boolean } | { error: MemberFailure };

export type CidrExplanation =
  | { ok: false; error: CidrFailure }
  | { ok: true; facts: CidrFacts; member: CidrMember | null };

type Parsed = { family: 'ipv4' | 'ipv6'; value: bigint };

/** Explain a network and, when given, whether a second address belongs to it. */
export function explainCidr(input: string, member = ''): CidrExplanation {
  const parsed = parseNetwork(input);
  if (!parsed.ok) return parsed;
  const { family, prefix, network, last, count } = parsed.range;
  const format = family === 'ipv4' ? formatV4 : formatV6;
  const facts: CidrFacts = {
    family,
    network: `${format(network)}/${prefix}`,
    prefix,
    first: format(network),
    last: format(last),
    count: count.toString(10),
    netmask: family === 'ipv4' ? formatV4(v4Netmask(prefix)) : null,
    broadcast: family === 'ipv4' && prefix <= 30 ? formatV4(last) : null,
  };
  return { ok: true, facts, member: explainMember(member, family, network, last) };
}

function explainMember(
  member: string,
  family: Parsed['family'],
  network: bigint,
  last: bigint,
): CidrMember | null {
  const text = member.trim();
  if (text.length === 0) return null;
  if (text.length > CIDR_INPUT_MAX) return { error: 'malformed' };
  const parsed = parseAddress(text);
  if (!parsed) return { error: 'malformed' };
  if (parsed.family !== family) return { error: 'family' };
  const address = parsed.family === 'ipv4' ? formatV4(parsed.value) : formatV6(parsed.value);
  return { address, inside: parsed.value >= network && parsed.value <= last };
}

type NetworkRange = {
  family: Parsed['family'];
  prefix: number;
  network: bigint;
  last: bigint;
  count: bigint;
};

function parseNetwork(
  input: string,
): { ok: false; error: CidrFailure } | { ok: true; range: NetworkRange } {
  const text = input.trim();
  if (text.length === 0) return { ok: false, error: 'empty' };
  if (text.length > CIDR_INPUT_MAX) return { ok: false, error: 'too-long' };
  const slash = text.indexOf('/');
  if (slash <= 0 || text.indexOf('/', slash + 1) !== -1) return { ok: false, error: 'malformed' };
  const address = parseAddress(text.slice(0, slash));
  const prefixText = text.slice(slash + 1);
  if (!address || !/^(0|[1-9]\d{0,2})$/u.test(prefixText)) return { ok: false, error: 'malformed' };
  const prefix = Number(prefixText);
  const width = address.family === 'ipv4' ? 32 : 128;
  if (prefix > width) return { ok: false, error: 'prefix' };
  const hostBits = width - prefix;
  const hostMask = hostBits === 0 ? 0n : (1n << BigInt(hostBits)) - 1n;
  const widthMask = (1n << BigInt(width)) - 1n;
  const network = address.value & (widthMask ^ hostMask);
  return {
    ok: true,
    range: {
      family: address.family,
      prefix,
      network,
      last: network + hostMask,
      count: 1n << BigInt(hostBits),
    },
  };
}

function parseAddress(text: string): Parsed | null {
  const value = text.trim();
  if (value.length === 0) return null;
  if (value.includes(':')) {
    const parsed = parseV6(value);
    return parsed === null ? null : { family: 'ipv6', value: parsed };
  }
  if (value.includes('.')) {
    const parsed = parseV4(value);
    return parsed === null ? null : { family: 'ipv4', value: parsed };
  }
  return null;
}

function parseV4(text: string): bigint | null {
  const parts = text.split('.');
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^(0|[1-9]\d{0,2})$/u.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = (value << 8n) + BigInt(octet);
  }
  return value;
}

/** Hex groups, `::` once, and an optional dotted IPv4 tail for the last 32 bits. */
function parseV6(text: string): bigint | null {
  if (text.includes('%') || text.includes(':::')) return null;
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const left = groupsOf(halves[0] ?? '');
  if (!left) return null;
  if (halves.length === 1) return left.length === 8 ? groupsToValue(left) : null;
  const right = groupsOf(halves[1] ?? '');
  if (!right || left.length + right.length > 7) return null;
  const zeros = Array.from({ length: 8 - left.length - right.length }, () => 0);
  return groupsToValue([...left, ...zeros, ...right]);
}

function groupsOf(side: string): number[] | null {
  if (side.length === 0) return [];
  const parts = side.split(':');
  const groups: number[] = [];
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index] ?? '';
    if (part.includes('.')) {
      if (index !== parts.length - 1) return null;
      const v4 = parseV4(part);
      if (v4 === null) return null;
      groups.push(Number((v4 >> 16n) & 0xffffn), Number(v4 & 0xffffn));
      continue;
    }
    if (!/^[\da-f]{1,4}$/iu.test(part)) return null;
    groups.push(Number.parseInt(part, 16));
  }
  return groups;
}

function groupsToValue(groups: readonly number[]): bigint {
  let value = 0n;
  for (const group of groups) value = (value << 16n) + BigInt(group);
  return value;
}

function formatV4(value: bigint): string {
  const parts: string[] = [];
  for (let shift = 24; shift >= 0; shift -= 8)
    parts.push(String(Number((value >> BigInt(shift)) & 0xffn)));
  return parts.join('.');
}

/** RFC 5952: lowercase, no leading zeros, and the longest leftmost run of at least two zero groups. */
function formatV6(value: bigint): string {
  const groups = Array.from({ length: 8 }, (_, index) =>
    ((value >> BigInt((7 - index) * 16)) & 0xffffn).toString(16),
  );
  let bestStart = -1;
  let bestLength = 0;
  for (let index = 0; index < groups.length;) {
    if (groups[index] !== '0') {
      index += 1;
      continue;
    }
    let end = index;
    while (end < groups.length && groups[end] === '0') end += 1;
    if (end - index > bestLength) {
      bestStart = index;
      bestLength = end - index;
    }
    index = end;
  }
  if (bestLength < 2) return groups.join(':');
  const head = groups.slice(0, bestStart).join(':');
  const tail = groups.slice(bestStart + bestLength).join(':');
  return `${head}::${tail}`;
}

function v4Netmask(prefix: number): bigint {
  if (prefix === 0) return 0n;
  return ((1n << BigInt(prefix)) - 1n) << BigInt(32 - prefix);
}

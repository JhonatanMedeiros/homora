/**
 * IPv4 and IPv6 arithmetic for recorded address plans. Everything is computed from the numbers,
 * never by listing addresses, so a /8 or a /48 costs the same as a /30. Nothing here probes a
 * network.
 */
export type IpFamily = 4 | 6;
export type IpAddress = { family: IpFamily; value: bigint };
export type Cidr = { family: IpFamily; base: bigint; prefix: number; last: bigint };

const BITS = { 4: 32n, 6: 128n } as const;

function parseV4(text: string): bigint | null {
  const parts = text.split('.');
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    // A leading zero reads as octal in some tools, so it is refused rather than guessed.
    if (!/^(?:0|[1-9]\d{0,2})$/u.test(part) || Number(part) > 255) return null;
    value = (value << 8n) | BigInt(part);
  }
  return value;
}

function groupsOf(text: string): bigint[] | null {
  if (text === '') return [];
  const groups: bigint[] = [];
  const parts = text.split(':');
  for (const [index, part] of parts.entries()) {
    if (part.includes('.')) {
      // An embedded IPv4 tail takes the last two groups.
      const tail = index === parts.length - 1 ? parseV4(part) : null;
      if (tail === null) return null;
      groups.push(tail >> 16n, tail & 0xffffn);
    } else if (/^[0-9a-f]{1,4}$/u.test(part)) groups.push(BigInt(`0x${part}`));
    else return null;
  }
  return groups;
}

function parseV6(text: string): bigint | null {
  const halves = text.toLowerCase().split('::');
  if (halves.length > 2) return null;
  const head = groupsOf(halves[0] ?? '');
  const tail = halves.length === 2 ? groupsOf(halves[1] ?? '') : [];
  if (!head || !tail) return null;
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const all = [...head, ...Array.from({ length: missing }, () => 0n), ...tail];
  return all.reduce((value, group) => (value << 16n) | group, 0n);
}

/** Zone identifiers, ports and prefixes are not part of an address and are refused. */
export function parseIp(text: string): IpAddress | null {
  const value = text.trim();
  if (value.length > 45) return null;
  const family: IpFamily = value.includes(':') ? 6 : 4;
  const parsed = family === 4 ? parseV4(value) : parseV6(value);
  return parsed === null ? null : { family, value: parsed };
}

/** The canonical text of an address: dotted IPv4, or IPv6 as RFC 5952 writes it. */
export function formatIp({ family, value }: IpAddress): string {
  if (family === 4)
    return [24n, 16n, 8n, 0n].map((shift) => String((value >> shift) & 255n)).join('.');
  const groups = Array.from({ length: 8 }, (_, index) =>
    Number((value >> BigInt(112 - index * 16)) & 0xffffn),
  );
  let best = { start: -1, length: 0 };
  for (let start = 0; start < 8; start++) {
    let length = 0;
    while (start + length < 8 && groups[start + length] === 0) length++;
    if (length > best.length) best = { start, length };
  }
  const hex = groups.map((group) => group.toString(16));
  if (best.length < 2) return hex.join(':');
  return `${hex.slice(0, best.start).join(':')}::${hex.slice(best.start + best.length).join(':')}`;
}

/** Fixed width, so text order is numeric order within a family and the database can index it. */
export const ipKey = ({ family, value }: IpAddress) =>
  `${family}:${value.toString(16).padStart(32, '0')}`;

export function ipFromKey(key: string): IpAddress {
  return { family: key.startsWith('4:') ? 4 : 6, value: BigInt(`0x${key.slice(2)}`) };
}

/** Reads `address/prefix`; host bits are cleared, so `10.0.0.9/24` is the network `10.0.0.0/24`. */
export function parseCidr(text: string): Cidr | null {
  const [address, length, ...rest] = text.trim().split('/');
  if (!address || length === undefined || rest.length > 0 || !/^\d{1,3}$/u.test(length))
    return null;
  const ip = parseIp(address);
  const prefix = Number(length);
  if (!ip || prefix > Number(BITS[ip.family])) return null;
  const host = BITS[ip.family] - BigInt(prefix);
  const base = (ip.value >> host) << host;
  return { family: ip.family, base, prefix, last: base | ((1n << host) - 1n) };
}

export const formatCidr = (cidr: Cidr) =>
  `${formatIp({ family: cidr.family, value: cidr.base })}/${cidr.prefix}`;

export const cidrContains = (cidr: Cidr, ip: IpAddress) =>
  ip.family === cidr.family && ip.value >= cidr.base && ip.value <= cidr.last;

export const cidrsOverlap = (a: Cidr, b: Cidr) =>
  a.family === b.family && a.base <= b.last && b.base <= a.last;

/** In IPv4 subnets up to /30 the first and last addresses name the network and the broadcast. */
export const isReservedAddress = (cidr: Cidr, ip: IpAddress) =>
  cidr.family === 4 && cidr.prefix <= 30 && (ip.value === cidr.base || ip.value === cidr.last);

/** Addresses a host could be given. */
export function usableSize(cidr: Cidr): bigint {
  const size = cidr.last - cidr.base + 1n;
  return cidr.family === 4 && cidr.prefix <= 30 ? size - 2n : size;
}

export type Gap = { from: string; to: string; size: string };

/**
 * The ranges between the recorded addresses of a subnet. A gap is unrecorded, not verified free.
 * `keys` must be the sorted address keys inside the subnet.
 */
export function unrecordedRanges(cidr: Cidr, keys: readonly string[]): Gap[] {
  const reserved = cidr.family === 4 && cidr.prefix <= 30;
  let next = reserved ? cidr.base + 1n : cidr.base;
  const end = reserved ? cidr.last - 1n : cidr.last;
  const gaps: Gap[] = [];
  const add = (from: bigint, to: bigint) => {
    if (to < from) return;
    gaps.push({
      from: formatIp({ family: cidr.family, value: from }),
      to: formatIp({ family: cidr.family, value: to }),
      size: String(to - from + 1n),
    });
  };
  for (const key of keys) {
    const { value } = ipFromKey(key);
    add(next, value - 1n);
    if (value + 1n > next) next = value + 1n;
  }
  add(next, end);
  return gaps;
}

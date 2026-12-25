/** Vocabulary of the network devices kept in the inventory. */

/** How a device reaches the network, as a person or a source says it. */
export const DEVICE_LINK_TYPES = ['unknown', 'wired', 'wifi', 'virtual'] as const;
export type DeviceLinkType = (typeof DEVICE_LINK_TYPES)[number];

/**
 * What the record says a thing is, for the icon it gets when nobody chose one. The starter
 * category `network` is left out: every new device starts in it, so it says nothing.
 */
export const DEVICE_TYPES = ['access-point', 'server', 'mini-pc', 'nas', 'ups'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const recordedDeviceType = (
  category: string | null,
  accessPoint: boolean,
): DeviceType | null =>
  accessPoint ? 'access-point' : (DEVICE_TYPES.find((type) => type === category) ?? null);

/** `stale` had evidence that is no longer current; `unknown` never had any. */
export const DEVICE_STATES = ['online', 'offline', 'stale', 'unknown'] as const;
export type DeviceState = (typeof DEVICE_STATES)[number];

/** Disagreements shown for a person to judge. None of them ever merges two records. */
export const DEVICE_CONFLICTS = [
  'presence',
  'address-shared',
  'address-mismatch',
  'mac-shared',
  // A controller reports the access point as disconnected while something else sees it.
  'access-point-disagrees',
] as const;
export type DeviceConflict = (typeof DEVICE_CONFLICTS)[number];

/** Why a device is listed as needing a look. */
export const DEVICE_ATTENTION = ['offline', 'conflict', 'weak-signal'] as const;
export type DeviceAttention = (typeof DEVICE_ATTENTION)[number];

/** A wireless reading at or below this is called weak. Only sources that report dBm count. */
export const WEAK_SIGNAL_DBM = -70;

/** Points of the last-hour line of one device: one for each stored five-minute bucket. */
export const DEVICE_USAGE_POINTS = 12;

/** Radio band of a wireless client or an access point reading, in GHz. */
export const DEVICE_BANDS = ['2.4', '5', '6'] as const;
export type DeviceBand = (typeof DEVICE_BANDS)[number];

export const ACCESS_POINT_STATES = [
  'connected',
  'disconnected',
  'pending',
  'heartbeat-missed',
  'isolated',
  'unknown',
] as const;
export type AccessPointState = (typeof ACCESS_POINT_STATES)[number];

/** Why the last reading of a source does not cover every client. */
export const NETWORK_READING_GAPS = [
  'truncated',
  'page-failed',
  'list-changed',
  'unreadable-items',
  'presence-unknown',
  'access-points-unavailable',
  'collection-disabled',
  'collection-unknown',
  /** The source's address leases could not be read: names and unseen clients are missing. */
  'leases-unavailable',
  /** More unlinked readings than are kept: some clients are counted but not listed. */
  'waiting-limit',
] as const;
export type NetworkReadingGap = (typeof NETWORK_READING_GAPS)[number];

/** Why the last attempt to read a source's clients gave nothing. */
export const NETWORK_READ_FAILURES = [
  'auth',
  'refused',
  'unsupported',
  'certificate',
  'rate-limited',
  'site',
  'unavailable',
] as const;
export type NetworkReadFailure = (typeof NETWORK_READ_FAILURES)[number];

/**
 * Only the reason an adapter declares; an error's own text never leaves. `changed` is a connection
 * edited while it was being read, whose answer is dropped.
 */
export function networkReadFailureOf(error: unknown): NetworkReadFailure | 'changed' {
  const { code, networkFailure } = (error ?? {}) as { code?: unknown; networkFailure?: unknown };
  if (code === 'integration-changed') return 'changed';
  return NETWORK_READ_FAILURES.find((reason) => reason === networkFailure) ?? 'unavailable';
}

export const DEVICE_LIMITS = {
  macs: 8,
  /** Items one collection from a source may carry. */
  batch: 1000,
  /** Sightings of one connection waiting for a person to link them. */
  unlinked: 500,
  /** Identifiable history that is no longer current is dropped after this long. */
  historyMs: 24 * 60 * 60 * 1000,
  pageSize: 25,
  /** How often a consented source is read; a reading stays current for twice this long. */
  collectionSeconds: 60,
} as const;

/** Lower-case, colon-separated, or null when the text is not a 48-bit hardware address. */
export function normalizeMac(text: string): string | null {
  const value = text.trim().toLowerCase();
  if (!/^(?:[0-9a-f]{12}|[0-9a-f]{2}([:-])(?:[0-9a-f]{2}\1){4}[0-9a-f]{2})$/u.test(value))
    return null;
  return value.replaceAll(/[:-]/gu, '').match(/../gu)!.join(':');
}

/**
 * A locally administered address, which phones and laptops rotate for privacy (and virtual
 * machines are often given). It cannot say two sightings are the same device.
 */
export const isRandomizedMac = (mac: string) => (Number.parseInt(mac.slice(0, 2), 16) & 0b10) !== 0;

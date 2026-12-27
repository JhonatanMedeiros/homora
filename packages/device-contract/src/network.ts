/**
 * The network summary inside `GET /api/device/status`: what the probes marked as connectivity
 * references last answered, added up by kind. It carries no name, address or hardware identifier,
 * and nothing of the inventory (ADR 0081).
 */
export const DEVICE_NETWORK_KINDS = ['external', 'local'] as const;
export type DeviceNetworkKind = (typeof DEVICE_NETWORK_KINDS)[number];

/**
 * `ok`: every reference outside maintenance just answered well. `attention`: some fail or answer
 * slowly. `down`: every one of them fails. `unknown`: none is known to fail, but some have no
 * current answer.
 */
export const DEVICE_NETWORK_STATES = ['ok', 'attention', 'down', 'maintenance', 'unknown'] as const;
export type DeviceNetworkState = (typeof DEVICE_NETWORK_STATES)[number];

export type DeviceNetworkLink = {
  kind: DeviceNetworkKind;
  state: DeviceNetworkState;
  /** References of this kind. */
  total: number;
  /** Those whose current check answered. Old checks are not counted. */
  answering: number;
  /** The newest check among them; null when none was checked yet. */
  checkedAt: string | null;
  /** Since when all of them fail; only while `state` is `down` and the incidents say when. */
  downSince: string | null;
  /** At least one of them was not checked when it should have been. */
  stale: boolean;
};

/** One entry per kind that has a reference. Empty when none was marked. */
export type DeviceNetwork = { links: DeviceNetworkLink[] };

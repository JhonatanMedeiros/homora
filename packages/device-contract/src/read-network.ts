import {
  DEVICE_NETWORK_KINDS,
  DEVICE_NETWORK_STATES,
  type DeviceNetwork,
  type DeviceNetworkLink,
} from './network.js';
import { isObject } from './read-fields.js';

const isTime = (value: unknown): value is string | null =>
  value === null || (typeof value === 'string' && Number.isFinite(Date.parse(value)));

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function readLink(value: unknown): DeviceNetworkLink | undefined {
  if (!isObject(value)) return undefined;
  const { total, answering, checkedAt, downSince } = value;
  const kind = DEVICE_NETWORK_KINDS.find((item) => item === value.kind);
  if (
    !kind ||
    !isCount(total) ||
    !isCount(answering) ||
    answering > total ||
    !isTime(checkedAt) ||
    !isTime(downSince)
  )
    return undefined;
  return {
    kind,
    // Whatever cannot be read is unknown, never healthy.
    state: DEVICE_NETWORK_STATES.find((item) => item === value.state) ?? 'unknown',
    total,
    answering,
    checkedAt,
    downSince,
    stale: value.stale === true,
  };
}

/**
 * Undefined when the server sends none, or sends one that cannot be read whole: a list with entries
 * missing would read as "no reference marked".
 */
export function readNetwork(value: unknown): DeviceNetwork | undefined {
  if (!isObject(value) || !Array.isArray(value.links)) return undefined;
  if (value.links.length > DEVICE_NETWORK_KINDS.length) return undefined;
  const links: DeviceNetworkLink[] = [];
  for (const entry of value.links) {
    const link = readLink(entry);
    if (!link || links.some((other) => other.kind === link.kind)) return undefined;
    links.push(link);
  }
  return { links };
}

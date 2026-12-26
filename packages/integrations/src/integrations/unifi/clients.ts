/**
 * Individual clients from `GET /v1/sites/{siteId}/clients` (UniFi Network API 11.1.65). The
 * operation is "List Connected Clients". `type` is TELEPORT, VPN, WIRED or WIRELESS. VPN and
 * Teleport have no MAC address and no uplink, so they are not called wired or Wi-Fi. Signal, band
 * and byte counters are not in this schema. Extra fields on a row are ignored. An optional classic
 * read may fill band and signal afterwards; this function does not.
 */
import { isIP } from 'node:net';
import type { NetworkClientReading } from '../../network-clients.js';
import { uuidOf } from './contracts.js';

const MAC = /^[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}$/i;

const hardwareAddress = (value: unknown) =>
  typeof value === 'string' && value.length <= 17 && MAC.test(value)
    ? value.toLowerCase().replaceAll('-', ':')
    : null;

/** A name that is only a MAC address is not a host name. */
const hostnameOf = (value: unknown) => {
  if (typeof value !== 'string' || value.length > 512) return null;
  const name = value
    .replaceAll(/\p{Cc}/gu, '')
    .trim()
    .slice(0, 253);
  return name && !MAC.test(name) ? name : null;
};

/** An optional address that is not an IP is dropped. The client stays. */
const addressOf = (value: unknown) =>
  typeof value === 'string' && value.length <= 45 && isIP(value) ? value : null;

/**
 * Null when the row has no usable id or its type is not one of the four documented ones. That row
 * is skipped. A missing MAC, uplink or address does not drop a row whose id is valid.
 */
export function parseClientRow(row: unknown): NetworkClientReading | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const raw = row as Record<string, unknown>;
  const id = uuidOf(raw.id);
  const type = raw.type;
  if (!id || (type !== 'WIRED' && type !== 'WIRELESS' && type !== 'VPN' && type !== 'TELEPORT'))
    return null;
  const shared = {
    id,
    hostname: hostnameOf(raw.name),
    address: addressOf(raw.ipAddress),
    online: true,
    band: null,
    signalDbm: null,
    signalPercent: null,
  };
  if (type === 'VPN' || type === 'TELEPORT') {
    return { ...shared, mac: null, linkType: 'unknown', accessPoint: null };
  }
  const uplink = uuidOf(raw.uplinkDeviceId);
  return {
    ...shared,
    mac: hardwareAddress(raw.macAddress),
    linkType: type === 'WIRELESS' ? 'wifi' : 'wired',
    // The uplink of a wired client is a switch, not an access point.
    accessPoint: type === 'WIRELESS' && uplink ? { id: uplink, name: null } : null,
  };
}

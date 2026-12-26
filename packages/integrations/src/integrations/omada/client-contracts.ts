/**
 * Parsers for the individual client list of the Omada Open API. Field names, units and code tables
 * are those of TP-Link's published schema of `GET /sites/{siteId}/clients` (see the fixture). A
 * field that is missing or out of its documented range is left out rather than interpreted.
 */
import type { NetworkAccessPointReading, NetworkClientReading } from '../../network-clients.js';
import { OmadaInvalid, STATUS_KEYS, parseEnvelope, type OmadaDeviceRow } from './contracts.js';

/** Some published versions stop at 100 entries a page; later ones accept up to 1000. */
export const CLIENT_PAGE_SIZE = 100;
export const CLIENT_MAX_PAGES = 10;

/** How full the page is gets judged over the whole list, which may move while it is read. */
export function parseClientPage(
  body: unknown,
  page: number,
): { totalRows: number; rows: unknown[] } {
  const { errorCode, result } = parseEnvelope(body);
  if (errorCode !== 0 || !result || typeof result !== 'object') throw new OmadaInvalid();
  const { totalRows, data, currentPage } = result as {
    totalRows?: unknown;
    data?: unknown;
    currentPage?: unknown;
  };
  if (currentPage !== undefined && currentPage !== page) throw new OmadaInvalid();
  if (typeof totalRows !== 'number' || !Number.isSafeInteger(totalRows) || totalRows < 0)
    throw new OmadaInvalid();
  if (!Array.isArray(data) || data.length > CLIENT_PAGE_SIZE) throw new OmadaInvalid();
  return { totalRows, rows: data };
}

const MAC = /^[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}$/i;
const hardwareAddress = (value: unknown) =>
  typeof value === 'string' && MAC.test(value) ? value.toLowerCase().replaceAll('-', ':') : null;
const text = (value: unknown, max: number) =>
  typeof value === 'string'
    ? value
        .replaceAll(/\p{Cc}/gu, '')
        .trim()
        .slice(0, max) || null
    : null;
const natural = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
/** `trafficDown` and `trafficUp` in bytes, `uptime` in seconds; published from 6.2.0. */
function trafficOf(raw: Record<string, unknown>) {
  const downloadBytes = natural(raw.trafficDown);
  const uploadBytes = natural(raw.trafficUp);
  return downloadBytes === null || uploadBytes === null
    ? {}
    : { traffic: { downloadBytes, uploadBytes, connectedSeconds: natural(raw.uptime) } };
}
const within = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : null;
/** `radioId`: 0 is 2.4 GHz, 1 and 2 are the two 5 GHz radios, 3 is 6 GHz. */
const BANDS = ['2.4', '5', '5', '6'] as const;

/** An unnamed client carries its own hardware address as the name; that is no name. */
const givenName = (value: unknown) => {
  const name = text(value, 253);
  return name && !MAC.test(name) ? name : null;
};

/** `onlineKnown` is false when the row does not say whether the client is connected. */
export function parseClientRow(
  row: unknown,
): { client: NetworkClientReading; onlineKnown: boolean } | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const raw = row as Record<string, unknown>;
  const mac = hardwareAddress(raw.mac);
  if (!mac) return null;
  const wireless = typeof raw.wireless === 'boolean' ? raw.wireless : null;
  const point = wireless ? hardwareAddress(raw.apMac) : null;
  const radio = wireless ? within(raw.radioId, 0, 3) : null;
  const address = text(raw.ip, 64);
  return {
    onlineKnown: typeof raw.active === 'boolean',
    client: {
      id: mac,
      mac,
      hostname: givenName(raw.name) ?? givenName(raw.hostName),
      address: address && address.length <= 45 ? address : null,
      linkType: wireless === null ? 'unknown' : wireless ? 'wifi' : 'wired',
      online: raw.active === true,
      accessPoint: point ? { id: point, name: text(raw.apName, 128) } : null,
      band: radio === null ? null : BANDS[radio]!,
      signalDbm: wireless ? within(raw.rssi, -127, 0) : null,
      signalPercent: wireless ? within(raw.signalLevel, 0, 100) : null,
      ...trafficOf(raw),
    },
  };
}

export function accessPointsOf(devices: readonly OmadaDeviceRow[]): NetworkAccessPointReading[] {
  return devices
    .filter((device) => device.type === 'ap')
    .flatMap((device) => {
      const id = hardwareAddress(device.mac);
      if (!id) return [];
      const key = typeof device.status === 'number' ? STATUS_KEYS[device.status] : undefined;
      return [
        {
          id,
          name: givenName(device.name)?.slice(0, 128) ?? id,
          status: key === 'heartbeatMissed' ? 'heartbeat-missed' : (key ?? 'unknown'),
        },
      ];
    });
}

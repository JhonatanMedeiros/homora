/**
 * Optional classic reads. Ubiquiti does not document these shapes. `stat/sta` follows the
 * Art-of-WiFi station sample (radio, signal, rssi, byte counters, is_wired) and the radio names
 * ng, na and 6e from kjmagnan1s. Client `tx_bytes` and `rx_bytes` have no cited direction from
 * the client's side, so they are never copied. `stat/device` follows LayerTM: `wanN.rx_bytes`
 * and `tx_bytes`. A port table and an uplink count the same traffic and are not read.
 */
import type { NetworkClientReading } from '../../network-clients.js';
import type { NetworkCountersReading, NetworkInterfaceCounters } from '../../network-counters.js';
import { uuidOf } from './contracts.js';

const MAC = /^[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}$/i;
const BANDS = { ng: '2.4', na: '5', '6e': '6' } as const;
type Band = (typeof BANDS)[keyof typeof BANDS];
const WANS = ['wan1', 'wan2', 'wan3', 'wan4', 'wan5', 'wan6'] as const;

const macOf = (value: unknown) =>
  typeof value === 'string' && value.length <= 17 && MAC.test(value)
    ? value.toLowerCase().replaceAll('-', ':')
    : null;

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/** A whole number of bytes, including a measured zero. Anything else is missing. */
const bytesOf = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;

/**
 * One classic page. The third-party notes use `{ meta: { rc: "ok" }, data: [] }`. Anything else,
 * including HTML that did not parse, is not this page.
 */
export function classicRows(body: unknown): unknown[] | null {
  const raw = record(body);
  const meta = raw && record(raw.meta);
  if (!meta || meta.rc !== 'ok' || !raw || !Array.isArray(raw.data)) return null;
  return raw.data;
}

export type StationMeasure = { mac: string; band: Band | null; signalDbm: number | null };

/**
 * One station. A wired row adds nothing. `radio` maps only the exact tokens ng, na and 6e.
 * `signal` is dBm only as an integer from -120 to 0. `rssi` is a different scale and is ignored.
 */
export function stationMeasure(row: unknown): StationMeasure | null {
  const raw = record(row);
  if (!raw) return null;
  const mac = macOf(raw.mac);
  if (!mac) return null;
  if (raw.is_wired === true) return { mac, band: null, signalDbm: null };
  const radio = raw.radio;
  const band =
    typeof radio === 'string' && Object.hasOwn(BANDS, radio)
      ? BANDS[radio as keyof typeof BANDS]
      : null;
  const signal = raw.signal;
  const signalDbm =
    typeof signal === 'number' && Number.isInteger(signal) && signal >= -120 && signal <= 0
      ? signal
      : null;
  return { mac, band, signalDbm };
}

/**
 * Copies band and signal onto official clients with the same MAC. A station with no official
 * client is ignored. A MAC that appears twice is left untouched. Bytes are not copied.
 */
export function applyStations(clients: Iterable<NetworkClientReading>, rows: readonly unknown[]) {
  const measures = new Map<string, StationMeasure>();
  const duplicated = new Set<string>();
  for (const row of rows) {
    const station = stationMeasure(row);
    if (!station) continue;
    if (measures.has(station.mac) || duplicated.has(station.mac)) {
      measures.delete(station.mac);
      duplicated.add(station.mac);
      continue;
    }
    measures.set(station.mac, station);
  }
  for (const client of clients) {
    if (!client.mac || duplicated.has(client.mac)) continue;
    const station = measures.get(client.mac);
    if (!station) continue;
    client.band = station.band;
    client.signalDbm = station.signalDbm;
  }
}

/** Official device id for a MAC, used so a counter id is not the MAC itself. */
export function officialMac(row: unknown): { id: string; mac: string } | null {
  const raw = record(row);
  if (!raw) return null;
  const id = uuidOf(raw.id);
  const mac = macOf(raw.macAddress);
  return id && mac ? { id, mac } : null;
}

/**
 * One interface per `wan1`..`wan6` that publishes both counters. `ids` maps a gateway MAC to the
 * official device id. The stored id is that UUID plus the wan name, so a port table, an uplink
 * and another gateway are not added together, and the MAC is not kept. No such counter is not an
 * empty success: the caller must not store a zero.
 */
export function deviceCounters(
  rows: readonly unknown[],
  ids: ReadonlyMap<string, string>,
): NetworkCountersReading | null {
  const interfaces: NetworkInterfaceCounters[] = [];
  let uptimeSeconds: number | null = null;
  let contributors = 0;
  for (const row of rows) {
    const raw = record(row);
    const mac = raw && macOf(raw.mac);
    const id = mac ? ids.get(mac) : undefined;
    if (!raw || !id) continue;
    let contributed = false;
    for (const name of WANS) {
      const wan = record(raw[name]);
      if (!wan) continue;
      const rxBytes = bytesOf(wan.rx_bytes);
      const txBytes = bytesOf(wan.tx_bytes);
      if (rxBytes === null || txBytes === null) continue;
      interfaces.push({ name, device: `${id}:${name}`, upSeconds: null, rxBytes, txBytes });
      contributed = true;
    }
    if (!contributed) continue;
    contributors += 1;
    uptimeSeconds = contributors === 1 ? bytesOf(raw.uptime) : null;
  }
  if (interfaces.length === 0) return null;
  return { uptimeSeconds, interfaces };
}

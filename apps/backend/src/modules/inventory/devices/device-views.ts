/**
 * Network devices as screens read them. State and conflicts are worked out on each read from what
 * a person typed, what a consented source currently says and the primary monitor; nothing here is
 * stored, merged or inferred from an absence.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, isNotNull, isNull, type SQL } from 'drizzle-orm';
import type {
  ListedDevice,
  NetworkDevice,
  NetworkDeviceDetail,
  NetworkDevicePage,
  NetworkDeviceQuery,
} from '@homora/contracts';
import {
  inventoryAddresses,
  inventoryAssets,
  inventoryDeviceSightings,
  inventoryDevices,
  inventoryMonitorLinks,
  inventoryNetworks,
  inventoryTopologyLinks,
  monitors,
  syncDatabase,
} from '@homora/db';
import {
  DEVICE_LIMITS,
  deviceTypeOf,
  isRandomizedMac,
  WEAK_SIGNAL_DBM,
  type DeviceAttention,
  type DeviceConflict,
  type DeviceState,
} from '@homora/shared';
import { z } from 'zod';
import { InventoryError } from '../errors.js';
import { assetRow } from '../lookups.js';
import { assetMonitors, type MonitorState, type MonitorStates } from '../monitor-links.js';
import { accessPointReports, deviceTypes, type ReportedPoint } from './access-points.js';
import { deviceUsage } from './device-usage.js';
import { readSightings, sightingView, type HeldSighting } from './sighting-status.js';

const devices = inventoryDevices;
const assets = inventoryAssets;

export const storedList = (text: string) => z.array(z.string()).parse(JSON.parse(text));

type Recorded = { address: string; network: { uid: string; name: string } };
type Primary = MonitorState & { name: string };

function deviceRows(db: DatabaseSync) {
  return syncDatabase(db)
    .select({ profile: devices, asset: assets })
    .from(devices)
    .innerJoin(assets, eq(assets.id, devices.assetId))
    .where(isNull(assets.archivedAt))
    .orderBy(asc(assets.name), asc(assets.id))
    .all();
}
type DeviceRow = ReturnType<typeof deviceRows>[number];

/**
 * The addresses, each within one network, and stable hardware addresses a device holds by what a
 * person typed or a consented source says. A source that stopped speaking claims nothing.
 */
function claimsOf(
  recorded: readonly Recorded[],
  macs: readonly string[],
  sightings: readonly HeldSighting[],
) {
  const addresses = recorded.map((item) => `${item.network.uid}|${item.address}`);
  const hardware = macs.filter((mac) => !isRandomizedMac(mac));
  for (const item of sightings) {
    if (item.status === 'current' && item.network && item.address)
      addresses.push(`${item.network.uid}|${item.address}`);
    if ((item.status === 'current' || item.status === 'expired') && item.mac && !item.randomized)
      hardware.push(item.mac);
  }
  return { addresses, hardware };
}

/** Who says they hold each key; a key with two owners is a conflict. */
type Claims = Map<string, Set<number>>;
const claim = (map: Claims, key: string, id: number) =>
  map.set(key, (map.get(key) ?? new Set()).add(id));
const shared = (map: Claims, key: string) => (map.get(key)?.size ?? 0) > 1;

const grouped = <T>(items: readonly T[], key: (item: T) => number) => {
  const map = new Map<number, T[]>();
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return map;
};

function recordedAddresses(db: DatabaseSync) {
  const found = syncDatabase(db)
    .select({
      assetId: inventoryAddresses.assetId,
      address: inventoryAddresses.address,
      uid: inventoryNetworks.uid,
      name: inventoryNetworks.name,
    })
    .from(inventoryAddresses)
    .innerJoin(inventoryNetworks, eq(inventoryNetworks.id, inventoryAddresses.networkId))
    .where(and(isNull(inventoryAddresses.releasedAt), isNotNull(inventoryAddresses.assetId)))
    .all()
    .map((row) => ({
      assetId: row.assetId!,
      address: row.address,
      network: { uid: row.uid, name: row.name },
    }));
  return grouped(found, (item) => item.assetId);
}

function primaryMonitors(db: DatabaseSync, states: MonitorStates) {
  const current = states();
  const links = syncDatabase(db)
    .select({
      assetId: inventoryMonitorLinks.assetId,
      monitorId: inventoryMonitorLinks.monitorId,
      primary: inventoryMonitorLinks.isPrimary,
      name: monitors.name,
    })
    .from(inventoryMonitorLinks)
    .innerJoin(monitors, eq(monitors.id, inventoryMonitorLinks.monitorId))
    .all();
  const counts = new Map<number, number>();
  const primaries = new Map<number, Primary>(
    links.flatMap((link): [number, Primary][] => {
      counts.set(link.assetId, (counts.get(link.assetId) ?? 0) + 1);
      if (!link.primary) return [];
      const state = current.get(link.monitorId);
      return [
        [
          link.assetId,
          {
            name: link.name,
            status: state?.status ?? 'unknown',
            stale: state?.stale ?? false,
            checkedAt: state?.checkedAt ?? null,
          },
        ],
      ];
    }),
  );
  return { counts, get: (assetId: number) => primaries.get(assetId) };
}

/** Everything the devices are read with, loaded once rather than per row. */
function loadDevices(db: DatabaseSync, states: MonitorStates, now: number, where?: SQL) {
  const rows = deviceRows(db);
  const sightings = readSightings(db, now, and(isNotNull(inventoryDeviceSightings.assetId), where));
  const names = new Map(
    syncDatabase(db)
      .select({ id: assets.id, uid: assets.uid, name: assets.name })
      .from(assets)
      .all()
      .map((row) => [row.id, { uid: row.uid, name: row.name }]),
  );
  const recorded = recordedAddresses(db);
  const held = grouped(sightings, (item) => item.assetId!);
  const monitorsOf = primaryMonitors(db, states);

  const claims = new Map(
    rows.map(({ profile }) => {
      const id = profile.assetId;
      return [id, claimsOf(recorded.get(id) ?? [], storedList(profile.macs), held.get(id) ?? [])];
    }),
  );
  const addressOwners: Claims = new Map();
  const macOwners: Claims = new Map();
  for (const [id, { addresses, hardware }] of claims) {
    for (const key of addresses) claim(addressOwners, key, id);
    for (const mac of hardware) claim(macOwners, mac, id);
  }
  const peers = recordedPeers(db, names);
  const points = accessPointReports(db, now);
  const types = deviceTypes(db);
  return {
    rows,
    names,
    recorded,
    held,
    monitorsOf,
    claims,
    addressOwners,
    macOwners,
    peers,
    points,
    types,
  };
}
type Loaded = ReturnType<typeof loadDevices>;

/** An interface two sources describe with different addresses, or one that differs from the plan. */
function addressMismatch(recorded: readonly Recorded[], current: readonly HeldSighting[]) {
  const planned = new Map<string, Set<string>>();
  for (const item of recorded)
    planned.set(item.network.uid, (planned.get(item.network.uid) ?? new Set()).add(item.address));
  const reported = new Map<string, string>();
  return current.some((item) => {
    if (!item.network || !item.address) return false;
    if (planned.get(item.network.uid)?.has(item.address) === false) return true;
    if (!item.mac) return false;
    const key = `${item.network.uid}|${item.mac}`;
    const other = reported.get(key);
    reported.set(key, item.address);
    return other !== undefined && other !== item.address;
  });
}

function deviceState(
  sightings: readonly HeldSighting[],
  primary: Primary | undefined,
  points: readonly ReportedPoint[],
) {
  // A controller that reports the access point as connected sees it, as a client's source does.
  const present =
    sightings.some((item) => item.status === 'current' && item.presence) ||
    points.some((point) => point.connected);
  const gone = points.some((point) => !point.connected);
  const measured = primary && !primary.stale && primary.status !== 'unknown' ? primary : null;
  let state: DeviceState = 'unknown';
  let basis: NetworkDevice['stateBasis'] = null;
  // A source that sees it and a check that cannot reach it disagree, so neither is believed; so do
  // a controller that lost an access point and anything that still sees it.
  const unreachable = present && measured?.status === 'unavailable';
  const disputed = gone && (present || measured?.status === 'available');
  const contradicted = unreachable || disputed;
  if (present && !contradicted) [state, basis] = ['online', 'source'];
  else if (gone && !contradicted) [state, basis] = ['offline', 'source'];
  else if (!present && !gone && measured)
    [state, basis] = [measured.status === 'available' ? 'online' : 'offline', 'monitor'];
  // Out of date is evidence that expired: a reading just taken is not, and one from a source
  // that stopped speaking is no evidence at all.
  else if (
    !contradicted &&
    (primary?.stale ||
      (!sightings.some((item) => item.status === 'current') &&
        sightings.some((item) => item.status === 'expired')))
  )
    state = 'stale';
  return { state, stateBasis: basis, unreachable, disputed };
}

function lastSeen(
  sightings: readonly HeldSighting[],
  primary: Primary | undefined,
  points: readonly ReportedPoint[],
) {
  // Sightings are ordered by when they were last seen.
  let latest: HeldSighting | undefined;
  for (const item of sightings) if (item.status !== 'ended') latest = item;
  let seen = latest
    ? { at: latest.lastSeenAt, origin: 'source' as const, name: latest.source.name }
    : null;
  for (const point of points)
    if (point.connected && point.at > (seen?.at ?? 0))
      seen = { at: point.at, origin: 'source', name: point.source.name };
  const checked = primary?.checkedAt ? Date.parse(primary.checkedAt) : Number.NaN;
  if (primary && checked > (seen?.at ?? 0))
    return { at: checked, origin: 'monitor' as const, name: primary.name };
  return seen;
}

/**
 * The records nothing reaches now, by the rules the device list calls offline: whether an access
 * point answers is the same question there and on the floor plan.
 */
export function offlineRecords(db: DatabaseSync, states: MonitorStates, now = Date.now()) {
  const held = grouped(
    readSightings(db, now, isNotNull(inventoryDeviceSightings.assetId)),
    (item) => item.assetId!,
  );
  const monitorsOf = primaryMonitors(db, states);
  const points = accessPointReports(db, now);
  return (assetId: number) =>
    deviceState(held.get(assetId) ?? [], monitorsOf.get(assetId), points.get(assetId) ?? [])
      .state === 'offline';
}

/** The latest current reading that says how the device is connected; a cable and Wi-Fi may both. */
function connectionNow(current: readonly HeldSighting[]): NetworkDevice['connection'] {
  const present = current.filter((item) => item.presence);
  // Ordered by when they were last seen.
  const wireless = present.filter((item) => item.linkType === 'wifi');
  const found = wireless.at(-1) ?? present.at(-1);
  return found
    ? {
        source: found.source,
        linkType: found.linkType,
        accessPoint: found.accessPoint,
        band: found.band,
        signalDbm: found.signalDbm,
        signalPercent: found.signalPercent,
      }
    : null;
}

/** The newest link a person recorded from each record to another one, still in force. */
function recordedPeers(
  db: DatabaseSync,
  names: ReadonlyMap<number, { uid: string; name: string }>,
) {
  const rows = syncDatabase(db)
    .select()
    .from(inventoryTopologyLinks)
    .where(isNull(inventoryTopologyLinks.endedAt))
    .orderBy(asc(inventoryTopologyLinks.createdAt), asc(inventoryTopologyLinks.id))
    .all();
  return new Map(
    rows.flatMap((row): [number, NonNullable<NetworkDevice['peer']>][] => {
      const peer = row.peerAssetId === null ? undefined : names.get(row.peerAssetId);
      return peer ? [[row.assetId, { ...peer, medium: row.medium! }]] : [];
    }),
  );
}

function attentionOf(
  state: DeviceState,
  conflicts: readonly DeviceConflict[],
  connection: NetworkDevice['connection'],
) {
  const reasons: [DeviceAttention, boolean][] = [
    ['offline', state === 'offline'],
    ['conflict', conflicts.length > 0],
    ['weak-signal', (connection?.signalDbm ?? 0) <= WEAK_SIGNAL_DBM],
  ];
  return reasons.filter(([, present]) => present).map(([code]) => code);
}

const unique = <T>(items: readonly T[], key: (item: T) => string) => [
  ...new Map(items.map((item) => [key(item), item])).values(),
];

function summarize(loaded: Loaded, { profile, asset }: DeviceRow): NetworkDevice {
  const id = profile.assetId;
  const sightings = loaded.held.get(id) ?? [];
  const open = sightings.filter((item) => item.status !== 'ended');
  const recorded = loaded.recorded.get(id) ?? [];
  const primary = loaded.monitorsOf.get(id);
  const points = loaded.points.get(id) ?? [];
  const { state, stateBasis, unreachable, disputed } = deviceState(sightings, primary, points);
  // The one that sees it speaks for it, as above.
  const point = points.find((item) => item.connected) ?? points[0];
  const current = open.filter((item) => item.status === 'current');

  const addresses = unique(
    [
      ...recorded.map((item) => ({
        address: item.address,
        network: item.network,
        origin: 'typed' as const,
      })),
      ...open.flatMap((item) =>
        item.address
          ? [{ address: item.address, network: item.network, origin: 'observed' as const }]
          : [],
      ),
    ],
    (item) => `${item.origin}|${item.network?.uid}|${item.address}`,
  );
  const macs = unique(
    [
      ...storedList(profile.macs).map((mac) => ({
        mac,
        randomized: isRandomizedMac(mac),
        origin: 'typed' as const,
      })),
      ...open.flatMap((item) =>
        item.mac
          ? [{ mac: item.mac, randomized: item.randomized, origin: 'observed' as const }]
          : [],
      ),
    ],
    (item) => `${item.origin}|${item.mac}`,
  );

  const claimed = loaded.claims.get(id)!;
  const found: [DeviceConflict, boolean][] = [
    ['presence', unreachable],
    ['access-point-disagrees', disputed],
    ['address-shared', claimed.addresses.some((key) => shared(loaded.addressOwners, key))],
    ['address-mismatch', addressMismatch(recorded, current)],
    ['mac-shared', claimed.hardware.some((mac) => shared(loaded.macOwners, mac))],
  ];

  const conflicts = found.filter(([, present]) => present).map(([code]) => code);
  const connection = connectionNow(current);

  return {
    uid: asset.uid,
    name: asset.name,
    icon: profile.icon,
    tags: storedList(profile.tags),
    linkType: profile.linkType,
    deviceType: loaded.types.get(id) ?? null,
    state,
    stateBasis,
    conflicts,
    addresses,
    macs,
    lastSeen: lastSeen(sightings, primary, points),
    host: loaded.names.get(profile.hostId ?? 0) ?? null,
    serviceCount: loaded.monitorsOf.counts.get(id) ?? 0,
    connection,
    accessPoint: point ? { source: point.source, connected: point.connected } : null,
    peer: loaded.peers.get(id) ?? null,
    attention: attentionOf(state, conflicts, connection),
  };
}

function searchable(loaded: Loaded, row: DeviceRow, device: NetworkDevice) {
  return [
    device.name,
    row.asset.notes,
    row.asset.manufacturer,
    row.asset.model,
    device.host?.name ?? '',
    ...device.tags,
    ...device.addresses.map((item) => item.address),
    ...device.macs.map((item) => item.mac),
    ...(loaded.held.get(row.profile.assetId) ?? []).map((item) => item.hostname ?? ''),
  ]
    .join('\u0000')
    .toLocaleLowerCase('en');
}

/**
 * Every device with what its own views say of it, and the open sightings behind that. Ended
 * intervals change none of it, and a roaming client leaves many, so they are not read.
 */
export function summarizeDevices(db: DatabaseSync, states: MonitorStates, now = Date.now()) {
  const read = loadDevices(db, states, now, isNull(inventoryDeviceSightings.endedAt));
  return read.rows.map((row) => ({
    assetId: row.profile.assetId,
    hostId: row.profile.hostId,
    /** The profile has been as it is at least since this. */
    profileSince: row.profile.updatedAt,
    device: summarize(read, row),
    sightings: read.held.get(row.profile.assetId) ?? [],
  }));
}
export type DeviceSummaryRow = ReturnType<typeof summarizeDevices>[number];

/** The connection type a person typed, or else the one a source reports now. */
const linkOf = (device: NetworkDevice) =>
  device.linkType === 'unknown' ? (device.connection?.linkType ?? 'unknown') : device.linkType;

const ATTENTION_SHOWN = 20;

const offline = (device: NetworkDevice) => device.attention.includes('offline');

export function listDevices(
  db: DatabaseSync,
  states: MonitorStates,
  query: NetworkDeviceQuery,
  now = Date.now(),
): NetworkDevicePage {
  const wanted = query.q?.trim().toLocaleLowerCase('en');
  // Only a search reads ended intervals, for the names a device had: the overview asks for this
  // list all the time, and a roaming client leaves many of them.
  const read = loadDevices(
    db,
    states,
    now,
    wanted ? undefined : isNull(inventoryDeviceSightings.endedAt),
  );
  const fromSource = (assetId: number) => {
    const open = (read.held.get(assetId) ?? []).filter((item) => item.status !== 'ended');
    if (query.source === 'manual') return open.length === 0;
    return open.some((item) => item.source.connectionId === Number(query.source));
  };
  const all = read.rows.map((row) => ({ row, device: summarize(read, row) }));
  const searched = all.filter(
    ({ row, device }) =>
      (!query.source || fromSource(row.profile.assetId)) &&
      (!wanted || searchable(read, row, device).includes(wanted)),
  );
  const found = searched.filter(
    ({ device }) =>
      (!query.state || device.state === query.state) &&
      (!query.link || linkOf(device) === query.link) &&
      (!query.attention || device.attention.length > 0),
  );
  const count = (matches: (device: NetworkDevice) => boolean) =>
    searched.filter(({ device }) => matches(device)).length;
  const size = DEVICE_LIMITS.pageSize;
  const page = Math.min(query.page ?? 1, Math.max(1, Math.ceil(found.length / size)));
  const shown = found.slice((page - 1) * size, page * size);
  const usage = deviceUsage(
    db,
    shown.map(({ row }) => row.profile.assetId),
    now,
  );
  return {
    items: shown.map(({ row, device }): ListedDevice =>
      Object.assign(device, { usage: usage.get(row.profile.assetId) ?? null }),
    ),
    total: found.length,
    registered: read.rows.length,
    page,
    pageSize: size,
    counts: {
      all: searched.length,
      online: count((device) => device.state === 'online'),
      observed: count((device) => device.state === 'online' || device.state === 'offline'),
      wifi: count((device) => linkOf(device) === 'wifi'),
      wired: count((device) => linkOf(device) === 'wired'),
      attention: count((device) => device.attention.length > 0),
      onlineWifi: count((device) => device.state === 'online' && linkOf(device) === 'wifi'),
      onlineWired: count((device) => device.state === 'online' && linkOf(device) === 'wired'),
    },
    attention: all
      .filter(({ device }) => device.attention.length > 0)
      // Those not answering first, so the cut never hides that something is off.
      .sort((a, b) => Number(offline(b.device)) - Number(offline(a.device)))
      .slice(0, ATTENTION_SHOWN)
      .map(({ device }) => ({ uid: device.uid, name: device.name, reasons: device.attention })),
  };
}

export function getDevice(
  db: DatabaseSync,
  states: MonitorStates,
  uid: string,
  now = Date.now(),
): NetworkDeviceDetail {
  const asset = assetRow(db, uid);
  const read = loadDevices(db, states, now);
  const row = read.rows.find((item) => item.profile.assetId === asset.id);
  if (!row) throw new InventoryError('inventory-not-found');
  const history = (read.held.get(asset.id) ?? []).map((item) => sightingView(item));
  history.reverse();
  return {
    ...summarize(read, row),
    usage: deviceUsage(db, [asset.id], now).get(asset.id) ?? null,
    version: asset.version,
    notes: asset.notes,
    statedType: deviceTypeOf(row.profile.deviceType),
    standalone: row.profile.origin === 'device',
    services: assetMonitors(db, uid, states),
    sightings: history,
  };
}

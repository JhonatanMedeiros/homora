// Records are created in order, each depending on the one before it.
/* oxlint-disable no-await-in-loop */
// The synthetic home network of the Network screens: a stand-in Omada Controller and OpenWrt router
// that Homora really reads, the records a person would add, and the past a new installation lacks.
import type { APIRequestContext } from '@playwright/test';
import { createServer } from 'node:https';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { certificate } from '../support/synthetic-certificate.js';
import { call } from './demo.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const GB = 1e9;
const OMADAC_ID = 'cccccccccccccccccccccccccccccccc';
const SITE_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const PASSWORD = 'synthetic-secret';
/** A public address that only exists on the container's loopback; see run.sh. */
const INTERNET = '1.1.1.1';

/** Hardware addresses of the range reserved for documentation. */
const mac = (last: number) => `00:00:5E:00:53:${last.toString(16).padStart(2, '0').toUpperCase()}`;

const ACCESS_POINTS = [
  { mac: mac(0xa1), name: 'AP Living room', status: 1 },
  { mac: mac(0xa2), name: 'AP Office', status: 1 },
  { mac: mac(0xa3), name: 'AP Garden', status: 0 },
];
type Client = {
  name: string;
  type: string;
  /** Index of the access point; none for a cable. */
  ap?: number;
  radio?: 0 | 1;
  rssi?: number;
  /** Traffic of the last day in GB. */
  used: number;
};
const CLIENTS: Client[] = [
  { name: 'Living room TV', type: 'tv', ap: 0, radio: 1, rssi: -54, used: 118 },
  { name: 'Alex phone', type: 'phone', ap: 0, radio: 1, rssi: -57, used: 14 },
  { name: 'Sam phone', type: 'phone', ap: 0, radio: 1, rssi: -66, used: 9 },
  { name: 'Kitchen speaker', type: 'speaker', ap: 0, radio: 0, rssi: -61, used: 1.4 },
  { name: 'Robot vacuum', type: 'vacuum', ap: 0, radio: 0, rssi: -72, used: 0.2 },
  { name: 'Front doorbell', type: 'doorbell', ap: 0, radio: 0, rssi: -76, used: 6 },
  { name: 'Thermostat', type: 'thermostat', ap: 0, radio: 0, rssi: -63, used: 0.1 },
  { name: 'Work laptop', type: 'laptop', ap: 1, radio: 1, rssi: -48, used: 52 },
  { name: 'Tablet', type: 'tablet', ap: 1, radio: 1, rssi: -59, used: 23 },
  { name: 'Office printer', type: 'printer', ap: 1, radio: 0, rssi: -55, used: 0.3 },
  { name: 'Desk plug', type: 'plug', ap: 1, radio: 0, rssi: -51, used: 0.1 },
  { name: 'Watch', type: 'watch', ap: 1, radio: 0, rssi: -68, used: 0.4 },
  { name: 'Game console', type: 'console', used: 61 },
  { name: 'Desktop PC', type: 'desktop', used: 74 },
];
const NEW_CLIENT = 'esp-2f41c0';

const rows = [
  ...CLIENTS,
  { name: NEW_CLIENT, type: '', ap: 1, radio: 0, rssi: -70, used: 0.1 },
].map((client, index) => {
  const point = client.ap === undefined ? undefined : ACCESS_POINTS[client.ap]!;
  const row = {
    mac: mac(index + 1),
    name: client.name.toLowerCase().replaceAll(' ', '-'),
    ip: `192.168.10.${100 + index}`,
    active: true,
    wireless: point !== undefined,
    trafficDown: Math.round(client.used * 3 * GB),
    trafficUp: Math.round(client.used * 0.3 * GB),
    uptime: (3 * DAY) / 1000,
  };
  if (!point) return row;
  return Object.assign(row, {
    apMac: point.mac,
    apName: point.name,
    radioId: client.radio,
    rssi: client.rssi,
    signalLevel: Math.max(5, Math.min(100, 2 * (client.rssi! + 100))),
  });
});
const wireless = rows.filter((row) => row.wireless).length;

function omada(url: URL) {
  const grid = (data: unknown[], extra = {}) => ({
    totalRows: data.length,
    currentPage: Number(url.searchParams.get('page') ?? 1),
    currentSize: data.length,
    data: data.slice(0, Number(url.searchParams.get('pageSize') ?? data.length)),
    ...extra,
  });
  const path = url.pathname;
  if (path.endsWith('/authorize/token')) return { accessToken: 'synthetic', expiresIn: 7200 };
  if (path.endsWith('/sites')) return grid([{ siteId: SITE_ID }]);
  if (path.endsWith('/history-enable')) return { clientStatEnable: true, clientsDataEnable: true };
  if (path.endsWith('/devices'))
    return grid(ACCESS_POINTS.map((item) => ({ ...item, type: 'ap' })));
  if (path.endsWith('/clients'))
    return grid(rows, {
      clientStat: { total: rows.length, wired: rows.length - wireless, wireless },
    });
  if (path.endsWith('/logs/alerts')) return grid([]);
  return undefined;
}

const started = Date.now();
const port = (more: object) => ({ present: true, devtype: 'dsa', up: true, ...more });
/** Seconds up: it has to advance with the clock, or the counters would look restarted. */
const upFor = (days: number) => days * 86_400 + Math.round((Date.now() - started) / 1000);
const lan = ['lan1', 'lan2', 'lan3', 'lan4'];
const routerReads: Record<string, () => unknown> = {
  'system board': () => ({ release: { version: '25.12.7' } }),
  'system info': () => ({ uptime: upFor(41) }),
  'network.interface dump': () => ({
    interface: [
      { interface: 'lan', up: true, uptime: upFor(40), device: 'br-lan', l3_device: 'br-lan' },
      {
        interface: 'wan',
        up: true,
        uptime: upFor(40),
        device: 'eth1',
        l3_device: 'eth1',
        route: [{ target: '0.0.0.0', mask: 0 }],
      },
    ],
  }),
  'network.device status': () => ({
    'br-lan': { present: true, type: 'bridge', up: true, 'bridge-members': lan },
    eth1: port({
      carrier: true,
      speed: '2500F',
      // 64 Mbps in and 9 Mbps out.
      statistics: {
        rx_bytes: 9e12 + Math.round((Date.now() - started) * 8_000),
        tx_bytes: 1e12 + Math.round((Date.now() - started) * 1_125),
      },
    }),
    lan1: port({ carrier: true, speed: '1000F' }),
    lan2: port({ carrier: true, speed: '100F' }),
    lan3: port({ carrier: false }),
    lan4: port({ up: false }),
  }),
  'luci-rpc getBoardJSON': () => ({
    network: {
      lan: { ports: lan, protocol: 'static' },
      wan: { device: 'eth1', protocol: 'dhcp' },
    },
  }),
  'iwinfo devices': () => ({ devices: [] }),
  'luci-rpc getDHCPLeases': () => ({ dhcp_leases: [] }),
};
function ubus(body: string) {
  const { id, params } = JSON.parse(body) as { id: number; params: [string, string, string] };
  const [, object, method] = params;
  const read = routerReads[`${object} ${method}`];
  const found =
    object === 'session' ? { ubus_rpc_session: 'b'.repeat(32), expires: 299 } : read?.();
  return found
    ? { jsonrpc: '2.0', id, result: [0, found] }
    : { jsonrpc: '2.0', id, error: { code: -32_002, message: 'Access denied' } };
}

/** Starts both stand-ins on the demo address, with a certificate made for this run. */
export async function startNetworkSources(host: string) {
  const { key, cert } = await certificate(host, 'IP');
  const listen = (portNumber: number, answer: (url: URL, body: string) => unknown) =>
    new Promise<void>((resolve) => {
      createServer({ key, cert }, (request, response) => {
        let body = '';
        request.on('data', (chunk) => (body += String(chunk)));
        request.on('end', () => {
          const found = answer(new URL(request.url!, `https://${host}`), body);
          response.writeHead(found ? 200 : 404, { 'content-type': 'application/json' });
          response.end(JSON.stringify(found ?? {}));
        });
      }).listen(portNumber, host, resolve);
    });
  await listen(8443, (url) => {
    const result = omada(url);
    return result && { errorCode: 0, msg: '', result };
  });
  await listen(8444, (_url, body) => ubus(body));
  return cert;
}

type Ref = { uid: string; name: string };
type Sighting = { id: number; hostname: string | null };

/** Returns what removes the sources again, so that later screens do not change with them. */
export async function seedNetwork(
  api: APIRequestContext,
  base: string,
  host: string,
  databasePath: string,
) {
  const send = <T = unknown>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown,
  ) => call<T>(api, base, method, path, body);
  const ca = await startNetworkSources(host);
  const common = { ca, allowPrivate: true };
  const controller = await send<{ id: number }>('POST', '/api/connections', {
    type: 'omada',
    name: 'Home controller',
    url: `https://${host}:8443`,
    omadacId: OMADAC_ID,
    siteId: SITE_ID,
    tokenId: 'demo',
    secret: PASSWORD,
    ...common,
  });
  const router = await send<{ id: number }>('POST', '/api/connections', {
    type: 'openwrt',
    name: 'Main router',
    url: `https://${host}:8444`,
    username: 'homora',
    secret: PASSWORD,
    ...common,
  });
  const probe = await send<{ id: number }>('POST', '/api/probes', {
    name: 'Public DNS',
    address: `http://${INTERNET}`,
    checkType: 'ping',
    checkInterval: 30,
    connectivityReference: true,
  });
  await send('PUT', `/api/inventory/network-sources/${controller.id}`, { individual: true });
  await send('PUT', `/api/network-traffic/sources/${router.id}`, { recording: true });

  // Consent starts a reading; its items become devices when a person says so.
  let seen: Sighting[] = [];
  for (let attempt = 0; attempt < 40 && seen.length < rows.length; attempt++) {
    await sleep(500);
    seen = (await send<{ unlinked: Sighting[] }>('GET', '/api/inventory/network-sources')).unlinked;
  }
  if (seen.length < rows.length) throw new Error(`Only ${seen.length} clients were read.`);
  for (const [index, client] of CLIENTS.entries()) {
    const device = await send<{ uid: string }>('POST', '/api/inventory/network-devices', {
      name: client.name,
      categoryUid: 'category-network',
      deviceType: client.type,
      linkType: client.ap === undefined ? 'wired' : 'wifi',
    });
    const sighting = seen.find(({ hostname }) => hostname === rows[index]!.name)!;
    await send(
      'POST',
      `/api/inventory/network-devices/${device.uid}/sightings/${sighting.id}/link`,
    );
  }

  const link = (fromUid: string, to: object) =>
    send('POST', '/api/inventory/topology/links', { fromUid, to });
  const equipment = new Map(
    (await send<{ items: Ref[] }>('GET', '/api/inventory/assets')).items.map((item) => [
      item.name,
      item.uid,
    ]),
  );
  for (const [name, deviceType] of [
    ['Edge router', 'router'],
    ['Core switch', 'switch'],
    ['Family NAS', 'nas'],
    ['pve1', 'server'],
    ['pve2', 'server'],
  ] as const)
    await send('POST', `/api/inventory/network-devices/${equipment.get(name)}`, {
      deviceType,
      linkType: 'wired',
    });
  const edge = equipment.get('Edge router')!;
  const core = equipment.get('Core switch')!;
  await link(edge, { type: 'internet' });
  await link(core, cable(edge));
  for (const name of ['Family NAS', 'pve1', 'pve2']) await link(equipment.get(name)!, cable(core));
  const points: string[] = [];
  for (const point of ACCESS_POINTS) {
    const { uid } = await send<{ uid: string }>('POST', '/api/inventory/network-devices', {
      name: point.name,
      categoryUid: 'category-network',
      deviceType: 'access-point',
      linkType: 'wired',
    });
    points.push(uid);
    await link(uid, {
      type: 'access-point',
      connectionId: controller.id,
      key: point.mac.toLowerCase(),
    });
    await link(uid, cable(core));
  }
  await seedHouse(send, points);

  // The probe's first check, and the second reading that gives the router a rate.
  await sleep(70_000);
  seedNetworkPast(databasePath, controller.id, router.id);
  return {
    probeId: probe.id,
    remove: async () => {
      for (const id of [controller.id, router.id]) await send('DELETE', `/api/connections/${id}`);
      await send('DELETE', `/api/probes/${probe.id}`);
    },
  };
}

const cable = (uid: string) => ({ type: 'device', uid, medium: 'cable' });
const room = (id: string, name: string, x: number, y: number, width: number, height: number) => ({
  id,
  locationUid: null,
  name,
  x,
  y,
  width,
  height,
});
const wall = (a: string, b: string, material: 'masonry' | 'concrete' | 'open') => ({
  a,
  b,
  material,
});

async function seedHouse(
  send: (method: 'PUT', path: string, body: unknown) => Promise<unknown>,
  points: string[],
) {
  await send('PUT', '/api/inventory/house', {
    version: 0,
    floors: [
      {
        uid: 'demo-ground-floor',
        name: 'Ground floor',
        rooms: [
          room('living', 'Living room', 0, 0, 6, 4.5),
          room('kitchen', 'Kitchen', 6, 0, 4, 4.5),
          room('office', 'Office', 0, 4.5, 3.5, 4),
          room('hall', 'Hall', 3.5, 4.5, 2.5, 4),
          room('bedroom', 'Bedroom', 6, 4.5, 4, 4),
          room('garage', 'Garage', 10, 0, 4.5, 8.5),
        ],
        walls: [
          wall('living', 'kitchen', 'open'),
          wall('living', 'hall', 'open'),
          wall('living', 'office', 'masonry'),
          wall('kitchen', 'bedroom', 'masonry'),
          wall('kitchen', 'garage', 'concrete'),
          wall('bedroom', 'garage', 'concrete'),
        ],
        accessPoints: [
          { assetUid: points[0], x: 3, y: 2 },
          { assetUid: points[1], x: 1.5, y: 7 },
        ],
      },
    ],
  });
}

/** Traffic and changes of the past week, always the same, up to the readings taken just now. */
function seedNetworkPast(databasePath: string, controllerId: number, routerId: number) {
  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA busy_timeout = 10000');
  const now = Date.now();
  const bucket = db.prepare(
    'INSERT OR IGNORE INTO network_traffic_buckets(connection_id,device,resolution,start_at,rx_bytes,tx_bytes,covered_ms) VALUES (?,?,?,?,?,?,?)',
  );
  /** Quiet at dawn, busy in the evening. */
  const load = (at: number) => {
    const hour = new Date(at).getHours() + new Date(at).getMinutes() / 60;
    const evening = Math.exp(-(((hour - 20.5) / 3) ** 2));
    const day = Math.exp(-(((hour - 13) / 4) ** 2));
    return 0.06 + 0.9 * evening + 0.35 * day + 0.05 * Math.sin(at / (9 * MINUTE));
  };
  db.exec('BEGIN');
  for (const [seconds, keep] of [
    [60, DAY],
    [300, 7 * DAY],
    [3600, 30 * DAY],
  ] as const) {
    const size = seconds * 1000;
    for (let at = Math.ceil((now - keep) / size) * size; at < now - size; at += size) {
      const share = Math.max(0.02, load(at));
      bucket.run(
        routerId,
        'eth1',
        seconds,
        at,
        Math.round(share * 16e6 * seconds),
        Math.round(share * 2.4e6 * seconds),
        size,
      );
    }
  }

  const sightings = new Map(
    (
      db
        .prepare(
          'SELECT id, hostname FROM inventory_device_sightings WHERE connection_id=? AND ended_at IS NULL',
        )
        .all(controllerId) as { id: number; hostname: string }[]
    ).map((row) => [row.hostname, row.id]),
  );
  const usage = db.prepare(
    'INSERT OR IGNORE INTO network_client_traffic(sighting_id,start_at,download_bytes,upload_bytes,covered_ms) VALUES (?,?,?,?,?)',
  );
  const size = 5 * MINUTE;
  const starts: number[] = [];
  for (let at = Math.ceil((now - DAY) / size) * size; at < now - size; at += size) starts.push(at);
  const whole = starts.reduce((sum, at) => sum + Math.max(0.02, load(at)), 0);
  for (const [index, client] of CLIENTS.entries())
    for (const at of starts) {
      const bytes = (client.used * GB * Math.max(0.02, load(at))) / whole;
      usage.run(
        sightings.get(rows[index]!.name)!,
        at,
        Math.round(bytes * 0.9),
        Math.round(bytes * 0.1),
        size,
      );
    }

  // Readings kept all week, so that the changes below are not beside unread time.
  db.prepare('UPDATE network_source_periods SET start_at=? WHERE connection_id=?').run(
    now - 7 * DAY,
    controllerId,
  );
  const event = db.prepare(
    `INSERT INTO network_events(connection_id,sighting_id,kind,present,at,since,last_at,changes,
      from_access_point_key,from_access_point_name,to_access_point_key,to_access_point_name)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
  );
  type Point = (typeof ACCESS_POINTS)[number] | undefined;
  const add = (
    kind: string,
    minutesAgo: number,
    client: string | null,
    from?: Point,
    to?: Point,
    changes = 1,
  ) => {
    const at = now - minutesAgo * MINUTE;
    event.run(
      controllerId,
      client === null ? null : sightings.get(client)!,
      kind,
      kind === 'left' || kind === 'ap-offline' ? 0 : 1,
      at,
      at - MINUTE,
      at,
      changes,
      from?.mac.toLowerCase() ?? null,
      from?.name ?? null,
      to?.mac.toLowerCase() ?? null,
      to?.name ?? null,
    );
  };
  const [living, office, garden] = ACCESS_POINTS;
  add('roamed', 12, 'alex-phone', office, living);
  add('ap-offline', 48, null, undefined, garden);
  add('connected', 65, NEW_CLIENT, undefined, office);
  add('connected', 130, 'living-room-tv', undefined, living);
  add('connected', 175, 'sam-phone', undefined, living);
  add('intermittent', 240, 'front-doorbell', undefined, living, 4);
  add('left', 610, 'sam-phone', living);
  add('roamed', 655, 'tablet', living, office);
  add('connected', 690, 'work-laptop', undefined, office);
  db.exec('COMMIT');
  db.close();
}

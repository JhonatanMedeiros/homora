// Records are created in order, each depending on the one before it.
/* oxlint-disable no-await-in-loop */
// The synthetic installation the screenshots show: what the development seed does not create.
import { Client } from '../../apps/backend/node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js';
import { StreamableHTTPClientTransport } from '../../apps/backend/node_modules/@modelcontextprotocol/sdk/dist/esm/client/streamableHttp.js';
import type { APIRequestContext, BrowserContext } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';

export const ACCOUNT = {
  name: 'Alex Rivera',
  email: 'alex@example.test',
  password: 'screenshot-password-123',
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export async function call<T = unknown>(
  api: APIRequestContext,
  base: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  data?: unknown,
) {
  const response = await api.fetch(`${base}${path}`, { method, data, headers: { origin: base } });
  if (!response.ok())
    throw new Error(`${method} ${path}: ${response.status()} ${await response.text()}`);
  return (await response.json().catch(() => null)) as T;
}

/**
 * Past checks and hourly counts, which a new installation does not have. Each monitor repeats its
 * current observation with a varying latency and a few failures, always the same ones.
 */
export function seedHistory(databasePath: string, onlyMonitor?: number) {
  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA busy_timeout = 10000');
  const now = Date.now();
  const rows = db
    .prepare(
      'SELECT service_id AS id, signature, observation FROM service_observations WHERE ? IS NULL OR service_id = ?',
    )
    .all(onlyMonitor ?? null, onlyMonitor ?? null) as {
    id: number;
    signature: string;
    observation: string;
  }[];
  const history = db.prepare(
    'INSERT OR IGNORE INTO service_observation_history(service_id,signature,observed_at,observation) VALUES (?,?,?,?)',
  );
  const rollup = db.prepare(
    'INSERT OR REPLACE INTO service_uptime_rollup(service_id,hour,up,down,unknown) VALUES (?,?,?,?,0)',
  );
  db.exec('BEGIN');
  for (const { id, signature, observation } of rows) {
    const current = JSON.parse(observation) as { latencyMs?: number; status: string };
    const base = current.latencyMs && current.latencyMs > 500 ? current.latencyMs : 18 + (id % 9);
    for (let at = now - 14 * DAY, step = 0; at < now - HOUR / 2; at += 5 * 60_000, step++) {
      const wave = 1 + 0.35 * Math.sin(step / 11 + id) + 0.1 * Math.sin(step / 2.3);
      const failed = (step + id * 97) % 701 < 2;
      const sample = {
        ...current,
        status: failed ? 'unavailable' : 'available',
        latencyMs: Math.round(base * wave),
        observedAt: at,
      };
      history.run(id, signature, at, JSON.stringify(sample));
    }
    const first = Math.floor((now - 90 * DAY) / HOUR) * HOUR;
    for (let hour = first, step = 0; hour < now - HOUR; hour += HOUR, step++) {
      const down = (step + id * 131) % 977 < 2 ? 20 : 0;
      rollup.run(id, hour, 60 - down, down);
    }
  }
  db.exec('COMMIT');
  db.close();
}

/** An agent with two pending proposals, one rejected earlier for the activity log. */
export async function seedProposals(api: APIRequestContext, base: string, serviceHost: string) {
  const agent = await call<{ token: string }>(api, base, 'POST', '/api/agents', {
    name: 'Homelab assistant',
    scopes: ['services:read', 'proposals:create'],
  });
  const client = new Client({ name: 'screenshots', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${agent.token}` } },
    }),
  );
  const propose = async (args: Record<string, unknown>) => {
    const result = await client.callTool({ name: 'propose_service_card', arguments: args });
    if (result.isError) throw new TypeError(`Proposal refused: ${JSON.stringify(result.content)}`);
  };
  const services = await call<{ id: number; name: string }[]>(api, base, 'GET', '/api/services');
  const jellyfin = services.find(({ name }) => name === 'Jellyfin')!;
  await propose({
    op: 'create',
    service: { name: 'Mealie', url: 'https://recipes.home.example', category: 'Essentials' },
  });
  const [first] = await call<{ id: string }[]>(api, base, 'GET', '/api/proposals').then((list) =>
    Array.isArray(list) ? list : (list as unknown as { proposals: { id: string }[] }).proposals,
  );
  await call(api, base, 'POST', `/api/proposals/${first!.id}/review`, { approve: false });
  await propose({
    op: 'create',
    service: { name: 'Bazarr', url: 'https://bazarr.home.example', category: 'Media' },
  });
  await propose({
    op: 'update',
    id: jellyfin.id,
    service: {
      name: 'Jellyfin',
      url: `http://${serviceHost}:8096/`,
      category: 'Entertainment',
      description: 'Movies and series, on the media VM',
      icon: 'brand:jellyfin',
    },
  });
  await client.close();
}

const offline = { disconnected: 0, pending: 0, heartbeatMissed: 0, isolated: 0, unknown: 0 };

/** Connection type to the fields it asks for and the reading its widget shows. */
export const INTEGRATIONS: Record<
  string,
  { name: string; fields: Record<string, string>; data: unknown }
> = {
  'pi-hole': {
    name: 'Pi-hole',
    fields: { secret: 'demo' },
    data: { queries: 18423, blocked: 6310, percent: 34.3, domains: 104756, blocking: 'enabled' },
  },
  'adguard-home': {
    name: 'AdGuard Home',
    fields: { username: 'demo', secret: 'demo' },
    data: { running: true, protectionEnabled: true, version: 'v0.107.52' },
  },
  jellyfin: {
    name: 'Jellyfin',
    fields: {},
    data: { name: 'Media Server', version: '10.10.3' },
  },
  'home-assistant': {
    name: 'Living room temperature',
    fields: { entityId: 'sensor.living_room_temperature', secret: 'demo' },
    data: { entityId: 'sensor.living_room_temperature', state: '21.4', lastUpdated: '' },
  },
  'speedtest-tracker': {
    name: 'Speedtest Tracker',
    fields: { secret: 'demo' },
    data: { download: '941.6 Mbps', upload: '488.2 Mbps', ping: 8.4 },
  },
  portainer: {
    name: 'Portainer',
    fields: { secret: 'demo' },
    data: { environments: 4, up: 3, down: 1 },
  },
  netbird: { name: 'NetBird', fields: { secret: 'demo' }, data: { peers: 12, connected: 9 } },
  tailscale: {
    name: 'Tailscale',
    fields: { tailnet: 'example.ts.net', secret: 'demo' },
    data: { devices: 14, online: 11, updates: 2 },
  },
  cloudflare: { name: 'Cloudflare', fields: { secret: 'demo' }, data: { zones: 5, active: 5 } },
  healthchecks: {
    name: 'Healthchecks',
    fields: { secret: 'demo' },
    data: { checks: 18, up: 14, grace: 1, down: 1, paused: 1, new: 1 },
  },
  omada: {
    name: 'TP-Link Omada',
    fields: {
      omadacId: '0123456789abcdef0123456789abcdef',
      siteId: '0123456789abcdef01234567',
      tokenId: 'demo',
      secret: 'demo',
    },
    data: {
      clients: { total: 47, wireless: 35, wired: 12 },
      clientCollection: 'enabled',
      devices: {
        ap: { total: 3, connected: 3, ...offline },
        switch: { total: 2, connected: 2, ...offline },
        gateway: { total: 1, connected: 1, ...offline },
        other: 0,
      },
      alerts: { unresolved: 2, windowHours: 24 },
      unavailable: {},
    },
  },
};

/** Answers in the browser what would need another service or the internet. */
export async function mockExternalData(
  context: BrowserContext,
  connectionTypes: Map<number, string>,
) {
  const now = Date.now();
  await context.route(/\/api\/connections\/(\d+)\/data/u, (route) => {
    const id = Number(/connections\/(\d+)\/data/u.exec(route.request().url())![1]);
    const type = connectionTypes.get(id) ?? '';
    const data =
      type === 'coolify'
        ? { total: 12, running: 9, degraded: 1, stopped: 1, unknown: 1 }
        : INTEGRATIONS[type]?.data;
    if (!data) return route.fallback();
    return route.fulfill({ json: { data, checkedAt: new Date().toISOString() } });
  });
  await context.route(/\/api\/widget-sources\/feed\b/u, (route) =>
    route.fulfill({
      json: {
        feedTitle: 'Homelab blog',
        fetchedAt: now,
        stale: false,
        entries: [
          'Rebuilding my Proxmox cluster with three mini PCs',
          'Monitoring a homelab without drowning in alerts',
          'Backups you will actually restore',
          'A quiet NAS: fans, disks and silence',
          'Split DNS at home, step by step',
        ].map((title, index) => ({
          id: String(index),
          title,
          url: `https://blog.home.example/${index}`,
          publishedAt: now - (index + 1) * 2 * DAY,
        })),
      },
    }),
  );
  await context.route(/\/api\/widget-sources\/public-ip\b/u, (route) =>
    route.fulfill({
      json: {
        provider: 'ipify',
        addressFamily: 'ipv4',
        ipv4: '203.0.113.42',
        ipv6: null,
        ipv6Unavailable: false,
        fetchedAt: now,
        stale: false,
      },
    }),
  );
  await context.route(/\/api\/widget-sources\/domain-expiry\b/u, (route) =>
    route.fulfill({
      json: {
        fetchedAt: now,
        stale: false,
        domains: [
          { domain: 'example.com', status: 'ok', expiresAt: now + 262 * DAY },
          { domain: 'example.org', status: 'ok', expiresAt: now + 279 * DAY },
        ],
      },
    }),
  );
  await context.route(/\/api\/weather\?/u, (route) =>
    route.fulfill({
      json: {
        current: {
          temperature: 26,
          feelsLike: 27,
          humidity: 64,
          windSpeed: 9,
          condition: 'cloudy',
          isDay: true,
        },
        daily: [0, 1, 2, 3].map((offset) => ({
          date: new Date(now + offset * DAY).toISOString().slice(0, 10),
          tempMin: 20 + (offset % 2),
          tempMax: 31 - offset * 2,
          condition: offset > 1 ? 'rain' : 'thunderstorm',
          precipitationProbability: 40,
        })),
        location: { latitude: -23.55, longitude: -46.63, name: 'São Paulo' },
        unit: 'metric',
        provider: { id: 'open-meteo', attribution: 'Open-Meteo (CC BY 4.0)' },
        cache: { fetchedAt: now, expiresAt: now + HOUR, hit: false },
      },
    }),
  );
}

/** A rack with a few machines, scheduled jobs and runbooks, for the screens the seed leaves empty. */
export async function seedRecords(api: APIRequestContext, base: string) {
  type Ref = { uid: string; name: string };
  const location = await call<Ref>(api, base, 'POST', '/api/inventory/locations', {
    name: 'Home office',
    parentUid: null,
  });
  const rack = await call<Ref>(api, base, 'POST', '/api/inventory/racks', {
    name: 'Closet rack',
    locationUid: location.uid,
    heightU: 12,
  });
  const assets = [
    ['Edge router', 'network', 'Example', 'RT-5', 12, 1],
    ['Core switch', 'network', 'Example', 'SW-24', 11, 1],
    ['pve1', 'mini-pc', 'Example', 'Mini PC', 9, 1],
    ['pve2', 'mini-pc', 'Example', 'Mini PC', 8, 1],
    ['Family NAS', 'nas', 'Example', 'NAS 4-bay', 5, 2],
    ['UPS', 'ups', 'Example', 'UPS 900', 1, 2],
  ] as const;
  for (const [name, kind, manufacturer, model, startU, heightU] of assets) {
    const asset = await call<Ref & { version: number }>(
      api,
      base,
      'POST',
      '/api/inventory/assets',
      { name, categoryUid: `category-${kind}`, manufacturer, model, locationUid: location.uid },
    );
    await call(api, base, 'PUT', `/api/inventory/assets/${asset.uid}/placement`, {
      version: asset.version,
      rackUid: rack.uid,
      startU,
      heightU,
    });
  }

  for (const [name, hours, event] of [
    ['Nightly backup', 24, 'success'],
    ['Photo sync', 6, 'success'],
    ['Certificate renewal', 168, 'failure'],
  ] as const) {
    const created = await call<{ token: string; heartbeat?: { id: number }; id?: number }>(
      api,
      base,
      'POST',
      '/api/heartbeats',
      {
        name,
        schedule: { kind: 'interval', intervalMs: hours * HOUR, anchor: Date.now() },
        toleranceMs: HOUR / 2,
        maxRuntimeMs: null,
      },
    );
    const id = created.heartbeat?.id ?? created.id;
    const response = await api.post(`${base}/api/heartbeats/${id}/events`, {
      headers: { authorization: `Bearer ${created.token}` },
      data: { type: event, eventId: `demo-${id}` },
    });
    if (!response.ok()) throw new Error(`Heartbeat event: ${await response.text()}`);
  }

  for (const [title, purpose, steps] of [
    [
      'Restore a backup',
      'Bring the family files back after a disk failure.',
      ['Check the last successful backup', 'Restore to a spare folder', 'Compare and swap'],
    ],
    [
      'DNS is not answering',
      'Get name resolution working again.',
      ['Check the resolver container', 'Switch the router to the fallback resolver'],
    ],
  ] as const)
    await call(api, base, 'POST', '/api/knowledge/runbooks', {
      content: {
        title,
        purpose,
        applicability: 'Home network',
        instructions: '',
        steps: steps.map((step) => ({ title: step, detail: '' })),
      },
      monitorIds: [],
    });
}

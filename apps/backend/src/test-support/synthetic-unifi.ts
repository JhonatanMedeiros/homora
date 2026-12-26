/**
 * A stand-in for a UniFi console: HTTPS on loopback with a certificate made for the run, and the
 * local integration API only. Synthetic values. Loopback is a forbidden destination, so a test
 * replaces address lookup with `pinned`; TLS stays real.
 */
import https from 'node:https';
import { makeRouterCertificate } from './synthetic-ubus.js';

export const UNIFI_HOST = 'unifi.example.test';
export const UNIFI_SITE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const UNIFI_KEY = 'unifi-key-SYNTHETIC';

const site = {
  id: UNIFI_SITE,
  internalReference: 'default',
  name: 'Synthetic site',
};
const devices = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Synthetic AP',
    macAddress: '00:00:5e:00:53:10',
    ipAddress: '192.0.2.10',
    model: 'Synthetic AP model',
    state: 'ONLINE',
    features: ['accessPoint'],
    interfaces: ['radios'],
    supported: true,
    firmwareUpdatable: false,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Synthetic switch',
    macAddress: '00:00:5e:00:53:11',
    ipAddress: '192.0.2.11',
    model: 'Synthetic switch model',
    state: 'OFFLINE',
    features: ['switching'],
    interfaces: ['ports'],
    supported: true,
    firmwareUpdatable: false,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Synthetic gateway',
    macAddress: '00:00:5e:00:53:12',
    ipAddress: '192.0.2.12',
    model: 'Synthetic gateway model',
    state: 'ONLINE',
    features: ['gateway', 'accessPoint'],
    interfaces: ['ports', 'radios'],
    supported: true,
    firmwareUpdatable: false,
  },
];
const clients = [
  {
    access: { type: 'DEFAULT' },
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Synthetic phone',
    type: 'WIRELESS',
    ipAddress: '192.0.2.20',
    macAddress: '00:00:5e:00:53:20',
    uplinkDeviceId: '11111111-1111-4111-8111-111111111111',
    rssi: -50,
    tx_bytes: 20,
  },
  {
    access: { type: 'DEFAULT' },
    id: '55555555-5555-4555-8555-555555555555',
    name: 'Synthetic desktop',
    type: 'WIRED',
    ipAddress: '192.0.2.21',
    macAddress: '00:00:5e:00:53:21',
    uplinkDeviceId: '22222222-2222-4222-8222-222222222222',
  },
  {
    access: { type: 'DEFAULT' },
    id: '66666666-6666-4666-8666-666666666666',
    name: 'Synthetic vpn',
    type: 'VPN',
    ipAddress: '192.0.2.22',
  },
  {
    access: { type: 'DEFAULT' },
    id: '77777777-7777-4777-8777-777777777777',
    name: 'Synthetic teleport',
    type: 'TELEPORT',
    ipAddress: '192.0.2.23',
  },
];

export type UnifiRequest = { method: string; path: string; keyMatched: boolean };

/** How the two classic paths answer. The official paths are unchanged. */
export type UnifiInternalMode = 'ok' | 'unauthorized' | 'html' | 'redirect' | 'shape';

const stations = {
  meta: { rc: 'ok' },
  data: [
    {
      mac: '00:00:5E:00:53:20',
      radio: 'na',
      radio_proto: 'ac',
      rssi: 40,
      signal: -61,
      rx_bytes: 10,
      tx_bytes: 20,
      is_wired: false,
      channel: 52,
    },
    {
      mac: '00:00:5e:00:53:21',
      is_wired: true,
      radio: 'ng',
      signal: -40,
      rx_bytes: 1,
      tx_bytes: 2,
    },
  ],
};
const deviceStat = {
  meta: { rc: 'ok' },
  data: [
    {
      mac: '00:00:5e:00:53:12',
      type: 'ugw',
      uptime: 3600,
      wan1: { ifname: 'eth4', up: true, rx_bytes: 1000, tx_bytes: 2000, 'rx_bytes-r': 8 },
      wan2: { rx_bytes: 0, tx_bytes: 40 },
      port_table: [{ name: 'eth4', rx_bytes: 9000, tx_bytes: 8000 }],
      uplink: { rx_bytes: 1000, tx_bytes: 2000 },
    },
  ],
};

/** The certificate is its own CA, as a console with a private CA is attached in Homora. */
export const makeUnifiCertificate = () => makeRouterCertificate(UNIFI_HOST);

export async function startSyntheticUnifi(
  certificate: { key: string; cert: string },
  internal: { sta?: UnifiInternalMode; device?: UnifiInternalMode } = {},
) {
  const requests: UnifiRequest[] = [];
  const server = https.createServer(
    { key: certificate.key, cert: certificate.cert },
    (req, res) => {
      const url = new URL(req.url ?? '/', `https://${UNIFI_HOST}`);
      const header = req.headers['x-api-key'];
      const keyMatched = header === UNIFI_KEY;
      requests.push({ method: req.method ?? '', path: `${url.pathname}${url.search}`, keyMatched });
      const send = (status: number, body: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      if (req.method !== 'GET') {
        send(405, { code: 'method' });
        return;
      }
      if (!keyMatched) {
        send(401, { code: 'unauthorized', message: 'CONSOLE-MARKER' });
        return;
      }
      const limit = Number(url.searchParams.get('limit') ?? '200');
      const offset = Number(url.searchParams.get('offset') ?? '0');
      const page = (data: unknown[]) => ({
        offset,
        limit,
        count: data.length,
        totalCount: data.length,
        data,
      });
      if (url.pathname === '/proxy/network/integration/v1/info') {
        send(200, { applicationVersion: '11.1.65' });
        return;
      }
      if (url.pathname === '/proxy/network/integration/v1/sites') {
        send(200, page([site]));
        return;
      }
      if (url.pathname === `/proxy/network/integration/v1/sites/${UNIFI_SITE}/devices`) {
        send(200, page(devices));
        return;
      }
      const classic = (mode: UnifiInternalMode | undefined, body: unknown) => {
        if (mode === 'unauthorized') {
          send(401, { code: 'unauthorized', message: 'CONSOLE-MARKER' });
          return;
        }
        if (mode === 'redirect') {
          res.writeHead(302, { location: '/manage' });
          res.end();
          return;
        }
        if (mode === 'html') {
          res.writeHead(200, { 'content-type': 'text/html' });
          res.end('<html><body>sign in</body></html>');
          return;
        }
        if (mode === 'shape') {
          send(200, { unexpected: true });
          return;
        }
        send(200, body);
      };
      if (url.pathname === '/proxy/network/api/s/default/stat/sta') {
        classic(internal.sta, stations);
        return;
      }
      if (url.pathname === '/proxy/network/api/s/default/stat/device') {
        classic(internal.device, deviceStat);
        return;
      }
      if (url.pathname === `/proxy/network/integration/v1/sites/${UNIFI_SITE}/clients`) {
        // A zero limit is the summary: the total only, with no client rows.
        send(
          200,
          limit === 0
            ? { offset: 0, limit: 0, count: 0, totalCount: clients.length, data: [] }
            : page(clients),
        );
        return;
      }
      send(404, { code: 'missing' });
    },
  );
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Synthetic console did not start.');
  return {
    requests,
    url: `https://${UNIFI_HOST}:${address.port}`,
    pinned: async (destination: string, policy: { origins: readonly string[] }) => {
      const target = new URL(destination);
      if (!policy.origins.includes(target.origin)) throw new Error('Unauthorized destination.');
      return { url: target, address: { address: '127.0.0.1', family: 4 as const } };
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

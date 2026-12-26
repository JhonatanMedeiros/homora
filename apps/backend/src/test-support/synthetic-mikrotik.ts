/**
 * A stand-in for a RouterOS 7 REST service: HTTPS on loopback with a certificate made for the
 * run, HTTP Basic, and made-up answers. Synthetic values only.
 *
 * Loopback is a forbidden destination, so a test using it replaces the address lookup (and only
 * it) with `pinned`. TLS, the certificate name, the method and the body limit stay real.
 */
import https from 'node:https';
import { ROUTER_HOST } from './synthetic-ubus.js';

export type MikroTikRequest = { method: string; path: string; authorized: boolean };

const mac = (n: number) => `00:00:5E:00:53:${n.toString(16).padStart(2, '0').toUpperCase()}`;

export function syntheticMikroTik() {
  return {
    username: 'homora',
    password: 'password-SYNTHETIC',
    version: '7.26',
    uptime: '1d2h',
    /** `present` answers the menu. `absent` is HTTP 400, the manual's missing-command status. */
    wifi: 'present' as 'present' | 'absent',
    wireless: 'present' as 'present' | 'absent',
    /** Every read is HTTP 500, standing in for a group that lacks a policy. */
    denied: false,
    /** One success body larger than Homora accepts. */
    huge: false,
    interfaces: [
      {
        '.id': '*1',
        name: 'ether1',
        type: 'ether',
        running: 'true',
        disabled: 'false',
        'rx-byte': '1000000',
        'tx-byte': '500000',
      },
      {
        '.id': '*2',
        name: 'bridge',
        type: 'bridge',
        running: 'true',
        disabled: 'false',
        'rx-byte': '0',
        'tx-byte': '0',
      },
      {
        '.id': '*3',
        name: 'lo',
        type: 'loopback',
        running: 'true',
        disabled: 'false',
        'rx-byte': '0',
        'tx-byte': '0',
      },
    ],
    wifiClients: [
      {
        '.id': '*10',
        interface: 'wifi1',
        'mac-address': mac(0x10),
        uptime: '1h',
        'last-activity': '2s',
        signal: '-47',
        band: '5ghz-ax',
        bytes: 'tx:80000,rx:20000',
        authorized: 'true',
        ssid: 'synthetic-net',
        'eap-identity': 'synthetic-user',
        'dhcp-hostname': 'from-the-radio',
      },
    ],
    wirelessClients: [
      {
        '.id': '*20',
        interface: 'wlan1',
        'mac-address': mac(0x20),
        ap: 'false',
        uptime: '5m',
        'signal-strength': '-52dBm@6Mbps',
        bytes: 'tx:100,rx:40',
      },
    ],
    leases: [
      {
        '.id': '*31',
        'mac-address': mac(0x10),
        'active-mac-address': mac(0x10),
        address: '192.0.2.99',
        'active-address': '192.0.2.40',
        status: 'bound',
        'host-name': 'synthetic-handset',
      },
      {
        '.id': '*32',
        'mac-address': mac(0x11),
        'active-mac-address': mac(0x11),
        address: '192.0.2.41',
        'active-address': '192.0.2.41',
        status: 'bound',
        'host-name': 'synthetic-desktop',
      },
    ],
    requests: [] as MikroTikRequest[],
  };
}

function pick(row: Record<string, string>, fields: string[], list: boolean) {
  const out: Record<string, string> = {};
  if (list && row['.id']) out['.id'] = row['.id'];
  for (const field of fields) {
    const value = row[field];
    if (field !== '.id' && value !== undefined) out[field] = value;
  }
  return out;
}

export async function startSyntheticMikroTik(certificate: { key: string; cert: string }) {
  const state = syntheticMikroTik();
  const server = https.createServer(certificate, (request, response) => {
    const method = request.method ?? 'GET';
    const path = request.url ?? '';
    const authorized =
      request.headers.authorization ===
      `Basic ${Buffer.from(`${state.username}:${state.password}`, 'utf8').toString('base64')}`;
    state.requests.push({ method, path, authorized });
    request.resume();
    const send = (status: number, body?: unknown) => {
      response.writeHead(status, {
        'content-type': typeof body === 'string' ? 'application/json' : 'application/json',
      });
      response.end(
        typeof body === 'string' ? body : body === undefined ? '' : JSON.stringify(body),
      );
    };
    if (method !== 'GET') return send(405);
    if (!authorized) return send(401);
    if (state.denied) return send(500);
    if (state.huge) return send(200, `{"pad":"${'x'.repeat(2_000_001)}"}`);
    const url = new URL(path, 'https://router.example.test');
    const list = url.searchParams.get('.proplist');
    if (!list) return send(400);
    const fields = list.split(',');
    const pathname = url.pathname;
    if (pathname === '/rest/system/resource')
      return send(200, pick({ uptime: state.uptime, version: state.version }, fields, false));
    if (pathname === '/rest/interface')
      return send(
        200,
        state.interfaces.map((row) => pick(row, fields, true)),
      );
    if (pathname === '/rest/interface/wifi/registration-table') {
      if (state.wifi === 'absent') return send(400);
      return send(
        200,
        state.wifiClients.map((row) => pick(row, fields, true)),
      );
    }
    if (pathname === '/rest/interface/wireless/registration-table') {
      if (state.wireless === 'absent') return send(400);
      return send(
        200,
        state.wirelessClients.map((row) => pick(row, fields, true)),
      );
    }
    if (pathname === '/rest/ip/dhcp-server/lease')
      return send(
        200,
        state.leases.map((row) => pick(row, fields, true)),
      );
    return send(400);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Synthetic router did not start.');
  return {
    state,
    url: `https://${ROUTER_HOST}:${address.port}`,
    /** The loopback answer for this router's name, keeping the origin check of the real policy. */
    pinned: async (destination: string, policy: { origins: readonly string[] }) => {
      const url = new URL(destination);
      if (!policy.origins.includes(url.origin)) throw new Error('Unauthorized destination.');
      return { url, address: { address: '127.0.0.1', family: 4 as const } };
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

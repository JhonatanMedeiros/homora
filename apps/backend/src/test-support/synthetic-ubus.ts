/**
 * A stand-in for an OpenWrt router: HTTPS on loopback with a certificate made for the run, rpcd
 * style logins, sessions and access list, and made-up data. Synthetic values only.
 *
 * Loopback is a forbidden destination, so a test using it replaces the address lookup (and only
 * it) with `pinned`; TLS, the certificate name, the POST, the limits and redirects stay real.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import https from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const ROUTER_HOST = 'router.example.test';

/** A self-signed certificate that is its own CA, as the documentation tells a person to make. */
export function makeRouterCertificate(name = ROUTER_HOST) {
  const directory = mkdtempSync(join(tmpdir(), 'homora-ubus-test-'));
  const key = join(directory, 'key.pem');
  const cert = join(directory, 'cert.pem');
  try {
    execFileSync(
      'openssl',
      [
        ...'req -x509 -newkey rsa:2048 -nodes -days 1'.split(' '),
        '-keyout',
        key,
        '-out',
        cert,
        '-subj',
        `/CN=${name}`,
        '-addext',
        `subjectAltName=DNS:${name}`,
      ],
      { stdio: 'ignore' },
    );
    return { key: readFileSync(key, 'utf8'), cert: readFileSync(cert, 'utf8') };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export type UbusExchange = {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  body: { jsonrpc: string; id: number; method: string; params: unknown[] };
};

const mac = (n: number) => `00:00:5E:00:53:${n.toString(16).padStart(2, '0').toUpperCase()}`;
const counters = (rx: number, tx: number) => ({
  up: true,
  statistics: { rx_bytes: rx, tx_bytes: tx },
});

export function syntheticData() {
  return {
    uptime: 90_000,
    rx: 1_000_000,
    tx: 500_000,
    stations: [
      {
        mac: mac(1),
        signal: -55,
        inactive: 20,
        authorized: true,
        connected_time: 3600,
        // The access point's side: it sent what the client downloaded.
        rx: { bytes: 20_000 },
        tx: { bytes: 80_000 },
      },
    ],
  };
}

export async function startSyntheticRouter(certificate: { key: string; cert: string }) {
  const state = {
    data: syntheticData(),
    users: new Map([['homora', 'password-SYNTHETIC']]),
    /** `object method` names the login may call. */
    allowed: new Set([
      'system board',
      'system info',
      'network.interface dump',
      'network.device status',
      'iwinfo devices',
      'iwinfo info',
      'iwinfo assoclist',
      'luci-rpc getDHCPLeases',
      'luci-rpc getBoardJSON',
    ]),
    sessions: new Set<string>(),
    exchanges: [] as UbusExchange[],
    logins: 0,
    /** Replaces the whole HTTP answer, for broken ones. */
    broken: undefined as
      | { status?: number; headers?: Record<string, string>; body?: string }
      | ((id: number) => string)
      | undefined,
  };

  function read(name: string, device?: string): unknown {
    const { data } = state;
    switch (name) {
      case 'system board':
        return { hostname: 'synthetic-router', release: { version: '25.12.7' } };
      case 'system info':
        return { uptime: data.uptime };
      case 'network.interface dump':
        return {
          interface: [
            {
              interface: 'wan',
              up: true,
              uptime: data.uptime,
              l3_device: 'eth1',
              device: 'eth1',
            },
          ],
        };
      case 'network.device status':
        return {
          eth1: { ...counters(data.rx, data.tx), type: 'Network device', carrier: true },
        };
      case 'luci-rpc getBoardJSON':
        return {
          network: { wan: { device: 'eth1', protocol: 'dhcp', macaddr: mac(9) } },
          // Where a target keeps its factory Wi-Fi, which the login reads and nothing may keep.
          wlan: {
            defaults: {
              ssids: {
                '2g': { ssid: 'SYNTHETIC-factory-ssid', key: 'SYNTHETIC-factory-wifi-key' },
              },
            },
          },
        };
      case 'iwinfo devices':
        return { devices: ['phy0-ap0'] };
      case 'iwinfo info':
        return device === 'phy0-ap0'
          ? { mode: 'Master', ssid: 'Synthetic net', frequency: 5180 }
          : undefined;
      case 'iwinfo assoclist':
        return { results: data.stations };
      case 'luci-rpc getDHCPLeases':
        return {
          dhcp_leases: [
            { macaddr: mac(1), hostname: 'synthetic-phone', ipaddr: '192.0.2.21', expires: 60 },
            { macaddr: mac(3), hostname: 'synthetic-desktop', ipaddr: '192.0.2.23', expires: 60 },
          ],
        };
      default:
        return undefined;
    }
  }

  function answer({ id, params }: UbusExchange['body']) {
    const [sid, object, method, args] = params as [string, string, string, Record<string, string>];
    const reply = (more: object) => ({ jsonrpc: '2.0', id, ...more });
    const denied = reply({ error: { code: -32002, message: 'Access denied' } });
    if (object === 'session' && method === 'login') {
      state.logins += 1;
      if (sid !== '0'.repeat(32)) return denied;
      if (state.users.get(args.username ?? '') !== args.password) return reply({ result: [6] });
      const session = randomBytes(16).toString('hex');
      state.sessions.add(session);
      return reply({
        result: [0, { ubus_rpc_session: session, timeout: 300, expires: 299, acls: {} }],
      });
    }
    const name = `${object} ${method}`;
    if (!state.sessions.has(sid) || !state.allowed.has(name)) return denied;
    const found = read(name, args.device);
    return reply({ result: found === undefined ? [4] : [0, found] });
  }

  const server = https.createServer(certificate, (request, response) => {
    let text = '';
    request.on('data', (chunk: Buffer) => {
      text += chunk.toString('utf8');
    });
    request.on('end', () => {
      const body = JSON.parse(text || 'null') as UbusExchange['body'];
      state.exchanges.push({
        method: request.method ?? '',
        url: request.url ?? '',
        headers: request.headers,
        body,
      });
      const { broken } = state;
      if (typeof broken === 'function') {
        response.writeHead(200).end(broken(body.id));
        return;
      }
      if (broken) {
        response.writeHead(broken.status ?? 200, broken.headers).end(broken.body ?? '');
        return;
      }
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(answer(body)));
    });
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
      return { url, address: { address: '127.0.0.1', family: 4 } };
    },
    /** rpcd restarted or the router rebooted: sessions are gone and counters start again. */
    reboot() {
      state.sessions.clear();
      state.data = { ...syntheticData(), uptime: 40, rx: 2000, tx: 1000 };
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

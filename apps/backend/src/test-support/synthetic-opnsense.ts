/**
 * A stand-in for an OPNsense firewall: HTTPS on loopback with a certificate made for the run,
 * HTTP Basic and the read-only diagnostics paths. Synthetic values only. Shapes follow OPNsense
 * 26.7.11 (`system_information`, `system_time`, `pf_states`, `get_interface_statistics`, `get_arp`,
 * `get_ndp`, and the Kea lease search pages).
 *
 * Loopback is a forbidden destination, so a test using it replaces the address lookup (and only
 * it) with `pinned`; TLS, the certificate name, the request, the limits and redirects stay real.
 */
import https from 'node:https';

export const FIREWALL_HOST = 'firewall.example.test';

const KEY = 'SyntheticKey1234567890AB';
const SECRET = 'SyntheticSecret1234567890';

export type OpnSenseExchange = {
  method: string;
  url: string;
  authorization: string | undefined;
};

const mac = (n: number) => `00:00:5e:00:53:${n.toString(16).padStart(2, '0')}`;

/** English `formatUptime`: `HH:MM:SS`, or `N day(s), HH:MM:SS` once a day has passed. */
export function formatUptime(total: number) {
  const days = Math.floor(total / 86_400);
  const rest = total % 86_400;
  const clock = [Math.floor(rest / 3600), Math.floor((rest % 3600) / 60), rest % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  if (days === 0) return clock;
  return `${days} day${days === 1 ? '' : 's'}, ${clock}`;
}

export function syntheticFirewall() {
  return { uptime: 3723, rx: 1000, tx: 500 };
}

export async function startSyntheticFirewall(certificate: { key: string; cert: string }) {
  const state = {
    key: KEY,
    secret: SECRET,
    data: syntheticFirewall(),
    /** HTTP status the two Kea lease searches answer with. 200 is a page of leases. */
    leasesStatus: 200,
    exchanges: [] as OpnSenseExchange[],
  };

  const authorized = (header: string | undefined) =>
    header === `Basic ${Buffer.from(`${state.key}:${state.secret}`).toString('base64')}`;

  function statistics() {
    const { rx, tx } = state.data;
    const link = mac(0x10);
    return {
      statistics: {
        // One physical interface, three keys. The link row is network <Link#N>. On FreeBSD
        // 15.1 an address row is a smaller per-address counter, not a copy of the device
        // total. This row is larger on purpose: the parser must keep the link row and must
        // not add the address rows.
        [`[WAN] (igc0) / ${link}`]: {
          name: 'igc0',
          address: link,
          network: '<Link#1>',
          'received-bytes': rx,
          'sent-bytes': tx,
        },
        '[WAN] (igc0) / 192.0.2.1': {
          name: 'igc0',
          address: '192.0.2.1',
          'received-bytes': rx * 9,
          'sent-bytes': tx * 9,
        },
        '[WAN] (igc0) / 2001:db8::1': {
          name: 'igc0',
          address: '2001:db8::1',
          'received-bytes': rx,
          'sent-bytes': tx,
        },
        '[lo0] / 127.0.0.1': {
          name: 'lo0',
          address: '127.0.0.1',
          'received-bytes': 1,
          'sent-bytes': 1,
        },
      },
    };
  }

  function bodyFor(url: string): unknown {
    switch (url) {
      case '/api/diagnostics/system/system_information':
        return {
          name: 'firewall.example.test',
          versions: ['OPNsense 26.7.11-amd64', 'FreeBSD 14.3-RELEASE'],
          updates: 'Click to check for updates.',
        };
      case '/api/diagnostics/system/system_time':
        return { uptime: formatUptime(state.data.uptime), datetime: 'ignored' };
      case '/api/diagnostics/firewall/pf_states':
        return { current: '12', limit: '100000' };
      case '/api/diagnostics/interface/get_interface_statistics':
        return statistics();
      case '/api/diagnostics/interface/get_arp':
        return [
          {
            mac: mac(1),
            ip: '192.0.2.21',
            intf: 'igc1',
            expired: false,
            hostname: 'synthetic-phone',
            manufacturer: 'must-not-be-kept',
            intf_description: 'LAN',
          },
          {
            mac: mac(4),
            ip: '192.0.2.24',
            intf: 'igc1',
            expired: true,
            hostname: 'synthetic-expired',
          },
        ];
      case '/api/diagnostics/interface/get_ndp':
        return [
          {
            mac: mac(1),
            ip: '2001:db8::21',
            intf: 'igc1',
            manufacturer: 'must-not-be-kept',
            intf_description: 'LAN',
          },
        ];
      case '/api/kea/leases4/search':
        return {
          total: 3,
          rowCount: 3,
          current: 1,
          rows: [
            { address: '192.0.2.21', hwaddr: mac(1), hostname: '', state: 0, mac_info: 'drop' },
            {
              address: '192.0.2.23',
              hwaddr: mac(3),
              hostname: 'synthetic-desktop',
              state: 0,
            },
            {
              address: '192.0.2.99',
              hwaddr: mac(9),
              hostname: 'synthetic-inactive',
              state: 1,
            },
          ],
        };
      case '/api/kea/leases6/search':
        return {
          total: 1,
          rowCount: 1,
          current: 1,
          rows: [
            {
              address: '2001:db8::23',
              hwaddr: '',
              duid: '00:01:00:01:00:00:00:01',
              hostname: 'synthetic-v6',
              state: 0,
            },
          ],
        };
      default:
        return undefined;
    }
  }

  const server = https.createServer(certificate, (request, response) => {
    const url = request.url ?? '';
    state.exchanges.push({
      method: request.method ?? '',
      url,
      authorization: request.headers.authorization,
    });
    if (!authorized(request.headers.authorization)) {
      response.writeHead(401).end('{"message":"Authentication failed"}');
      return;
    }
    if (request.method !== 'GET' || url.includes('?')) {
      response.writeHead(405).end('');
      return;
    }
    const kea = url.startsWith('/api/kea/');
    if (kea && state.leasesStatus !== 200) {
      response.writeHead(state.leasesStatus).end('{"message":"denied"}');
      return;
    }
    const body = bodyFor(url);
    if (body === undefined) {
      response.writeHead(404).end('');
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Synthetic firewall did not start.');

  return {
    state,
    url: `https://${FIREWALL_HOST}:${address.port}`,
    /** The loopback answer for this firewall's name, keeping the origin check of the real policy. */
    pinned: async (destination: string, policy: { origins: readonly string[] }) => {
      const target = new URL(destination);
      if (!policy.origins.includes(target.origin)) throw new Error('Unauthorized destination.');
      return { url: target, address: { address: '127.0.0.1', family: 4 as const } };
    },
    /** The firewall restarted: uptime and counters start again. */
    reboot() {
      state.data = { uptime: 40, rx: 200, tx: 100 };
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

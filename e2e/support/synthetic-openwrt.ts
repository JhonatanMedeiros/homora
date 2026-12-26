/**
 * A stand-in for an OpenWrt router on the tests' network: ubus over HTTPS with a certificate
 * generated for the run and never kept, and made-up interfaces, stations and leases.
 */
import { randomUUID } from 'node:crypto';
import { IMAGE, docker, runLabels, runNetwork } from './docker.js';
import { certificate } from './synthetic-certificate.js';

/** Runs inside the container with no dependencies; the addresses are documentation ranges. */
const SERVER = `
const session = 'b'.repeat(32);
const port = (more) => ({ present: true, type: 'Network device', devtype: 'dsa', up: true, ...more });
const reads = {
  'system board': { release: { version: '25.12.7' } },
  'system info': { uptime: 90000 },
  'network.interface dump': {
    interface: [
      { interface: 'lan', up: true, uptime: 90000, device: 'br-lan', l3_device: 'br-lan' },
      {
        interface: 'wan', up: true, uptime: 90000, device: 'eth1', l3_device: 'eth1',
        route: [{ target: '0.0.0.0', mask: 0 }],
      },
    ],
  },
  'network.device status': {
    'br-lan': { present: true, type: 'bridge', up: true, 'bridge-members': ['lan1', 'lan2', 'lan3'] },
    eth1: port({ carrier: true, speed: '2500F', statistics: { rx_bytes: 2000000, tx_bytes: 1000000 } }),
    lan1: port({ carrier: true, speed: '1000F' }),
    lan2: port({ carrier: false }),
    lan3: port({ up: false }),
  },
  'luci-rpc getBoardJSON': {
    network: {
      lan: { ports: ['lan1', 'lan2', 'lan3', 'sfp'], protocol: 'static' },
      wan: { device: 'eth1', protocol: 'dhcp', macaddr: '00:00:5E:00:53:09' },
    },
  },
  'iwinfo devices': { devices: ['phy0-ap0'] },
  'iwinfo info': { mode: 'Master', ssid: 'Synthetic net', frequency: 5180 },
  'iwinfo assoclist': {
    results: [{ mac: '00:00:5E:00:53:01', signal: -58, inactive: 20, authorized: true }],
  },
  'luci-rpc getDHCPLeases': {
    dhcp_leases: [
      { macaddr: '00:00:5E:00:53:01', hostname: 'synthetic-phone', ipaddr: '192.0.2.21' },
      { macaddr: '00:00:5E:00:53:03', hostname: 'synthetic-desktop', ipaddr: '192.0.2.23' },
    ],
  },
};
function answer({ id, params: [sid, object, method, args] }) {
  const reply = (more) => ({ jsonrpc: '2.0', id, ...more });
  if (object === 'session' && method === 'login')
    return reply(
      args.username === 'homora' && args.password === 'synthetic-secret'
        ? { result: [0, { ubus_rpc_session: session, expires: 299 }] }
        : { result: [6] },
    );
  const found = reads[object + ' ' + method];
  return reply(
    sid === session && found
      ? { result: [0, found] }
      : { error: { code: -32002, message: 'Access denied' } },
  );
}
require('node:https')
  .createServer({ key: process.env.TLS_KEY, cert: process.env.TLS_CERT }, (request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      if (request.method !== 'POST' || request.url !== '/ubus') return response.writeHead(404).end();
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(answer(JSON.parse(body))));
    });
  })
  .listen(8443);
`;

export async function startSyntheticOpenWrt() {
  const host = `homora-e2e-openwrt-${randomUUID().slice(0, 8)}`;
  const { key, cert } = await certificate(host);
  await docker(
    'run',
    '-d',
    ...runLabels(),
    '--name',
    host,
    '--network',
    runNetwork(),
    '-e',
    `TLS_KEY=${key}`,
    '-e',
    `TLS_CERT=${cert}`,
    IMAGE,
    'node',
    '-e',
    SERVER,
  );
  return {
    url: `https://${host}:8443`,
    ca: cert,
    stop: async () => void (await docker('rm', '-f', '-v', host).catch(() => null)),
  };
}

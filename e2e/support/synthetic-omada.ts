/**
 * A stand-in for an Omada Controller on the tests' network: HTTPS with a certificate generated for
 * the run and never kept, and made-up sites, access points and clients.
 */
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { IMAGE, docker, runLabels, runNetwork } from './docker.js';

const run = promisify(execFile);

export const OMADAC_ID = 'cccccccccccccccccccccccccccccccc';
export const SITE_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';

/** Runs inside the container with no dependencies; the addresses are documentation ranges. */
const SERVER = `
const sites = [{ siteId: '${SITE_ID}' }];
const devices = [
  { mac: '00-00-5E-00-53-A1', type: 'ap', status: 1, name: 'Synthetic AP hall' },
  { mac: '00-00-5E-00-53-A2', type: 'ap', status: 0, name: 'Synthetic AP shed' },
];
const hall = { apMac: devices[0].mac, apName: devices[0].name, wireless: true, active: true };
const clients = [
  { ...hall, mac: '00-00-5E-00-53-01', name: 'synthetic-phone', ip: '192.0.2.21', radioId: 1,
    rssi: -58, signalLevel: 80 },
  { ...hall, mac: '00-00-5E-00-53-02', name: 'synthetic-sensor', ip: '192.0.2.22', radioId: 0,
    rssi: -71, signalLevel: 45 },
  { mac: '00-00-5E-00-53-03', name: 'synthetic-desktop', ip: '192.0.2.23', wireless: false,
    active: true },
];
const grid = (rows, url, extra) => ({
  totalRows: rows.length,
  currentPage: Number(url.searchParams.get('page') ?? 1),
  currentSize: Number(url.searchParams.get('pageSize') ?? rows.length),
  data: rows.slice(0, Number(url.searchParams.get('pageSize') ?? rows.length)),
  ...extra,
});
function result(url) {
  const path = url.pathname;
  if (path.endsWith('/authorize/token')) return { accessToken: 'synthetic', expiresIn: 7200 };
  if (path.endsWith('/sites')) return grid(sites, url);
  if (path.endsWith('/history-enable')) return { clientStatEnable: true, clientsDataEnable: true };
  if (path.endsWith('/devices')) return grid(devices, url);
  if (path.endsWith('/clients'))
    return grid(clients, url, { clientStat: { total: 3, wired: 1, wireless: 2 } });
  if (path.endsWith('/logs/alerts')) return grid([], url);
}
require('node:https')
  .createServer({ key: process.env.TLS_KEY, cert: process.env.TLS_CERT }, (request, response) => {
    const found = result(new URL(request.url, 'https://controller'));
    response.writeHead(found ? 200 : 404, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ errorCode: found ? 0 : -1, msg: '', result: found }));
  })
  .listen(8443);
`;

/** A self-signed certificate for the container's name, which the connection trusts as its CA. */
async function certificate(host: string) {
  const directory = await mkdtemp(join(tmpdir(), 'homora-e2e-tls-'));
  try {
    const key = join(directory, 'key.pem');
    const cert = join(directory, 'cert.pem');
    await run('openssl', [
      ...'req -x509 -newkey rsa:2048 -nodes -days 2'.split(' '),
      '-keyout',
      key,
      '-out',
      cert,
      '-subj',
      `/CN=${host}`,
      '-addext',
      `subjectAltName=DNS:${host}`,
    ]);
    return { key: await readFile(key, 'utf8'), cert: await readFile(cert, 'utf8') };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function startSyntheticOmada() {
  const host = `homora-e2e-omada-${randomUUID().slice(0, 8)}`;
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

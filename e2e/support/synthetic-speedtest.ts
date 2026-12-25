/**
 * A stand-in for a Speedtest Tracker on the tests' network: its two result reads over HTTPS with a
 * certificate generated for the run, and made-up measurements.
 */
import { randomUUID } from 'node:crypto';
import { IMAGE, docker, runLabels, runNetwork } from './docker.js';
import { certificate } from './synthetic-certificate.js';

/** Runs inside the container with no dependencies. */
const SERVER = `
const hour = 3600000;
const tested = (hoursAgo) => new Date(Math.floor(Date.now() / hour - hoursAgo) * hour).toISOString();
const result = (id, status, hoursAgo, more) => ({
  id,
  status,
  ping: null,
  download: null,
  upload: null,
  download_bits: null,
  upload_bits: null,
  created_at: tested(hoursAgo).slice(0, 19).replace('T', ' '),
  data: { timestamp: tested(hoursAgo), ...more.data },
  ...more.values,
});
const results = [
  result(2, 'failed', 1, {}),
  result(1, 'completed', 7, {
    values: {
      ping: 12.5,
      download: 12500000,
      upload: 2500000,
      download_bits: 100000000,
      upload_bits: 20000000,
      download_bits_human: '100 Mbps',
      upload_bits_human: '20 Mbps',
    },
    data: { ping: { jitter: 1.5 } },
  }),
];
require('node:https')
  .createServer({ key: process.env.TLS_KEY, cert: process.env.TLS_CERT }, (request, response) => {
    const { pathname: path, searchParams: query } = new URL(request.url, 'https://speedtest');
    const status = query.get('filter[status]');
    const listed = results.filter((item) => !status || item.status === status);
    const data = listed.slice(0, Number(query.get('page[size]')) || 25);
    const body =
      path === '/api/v1/results'
        ? { data, meta: { current_page: 1, last_page: 1, per_page: 25, total: listed.length } }
        : null;
    if (request.headers.authorization !== 'Bearer synthetic-token')
      return response.writeHead(401).end();
    if (!body) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  })
  .listen(8443);
`;

export async function startSyntheticSpeedtest() {
  const host = `homora-e2e-speedtest-${randomUUID().slice(0, 8)}`;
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

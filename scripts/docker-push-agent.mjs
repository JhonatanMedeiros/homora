import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const LABELS = new Set([
  'homora.url',
  'homora.name',
  'homora.group',
  'homora.description',
  'homora.icon',
  'homepage.href',
  'homepage.name',
  'homepage.group',
  'homepage.description',
  'homepage.icon',
]);
const MAX_DOCKER_BYTES = 4 * 1024 * 1024;

export function selectInventory(input) {
  if (!Array.isArray(input) || input.length > 1000) throw new Error('Invalid Docker inventory');
  const containers = [];
  for (const item of input) {
    if (
      !item ||
      typeof item !== 'object' ||
      !/^[a-f0-9]{64}$/.test(item.Id) ||
      !Array.isArray(item.Names)
    )
      throw new Error('Invalid Docker inventory');
    const labels = {};
    for (const [key, value] of Object.entries(item.Labels ?? {}))
      if (LABELS.has(key) && typeof value === 'string') labels[key] = value;
    if (!labels['homora.url'] && !labels['homepage.href']) continue;
    containers.push({ Id: item.Id, Names: item.Names.slice(0, 1), Labels: labels });
  }
  return { containers };
}
function response(req, limit) {
  return new Promise((resolve, reject) => {
    const deadline = setTimeout(() => req.destroy(new Error('Timeout')), 5000);
    req.once('close', () => clearTimeout(deadline));
    req.on('response', (res) => {
      if (res.statusCode !== 200 && res.statusCode !== 204) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      const chunks = [];
      let length = 0;
      res.on('data', (chunk) => {
        length += chunk.length;
        if (length > limit) req.destroy(new Error('Response too large'));
        else chunks.push(chunk);
      });
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
      res.on('aborted', () => reject(new Error('Response aborted')));
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error('Timeout')));
  });
}

// The container state rules of `packages/widgets/src/docker-state.ts`, repeated because the agent
// is a standalone file; shared fixtures test both.
const RUN_STATES = new Map([
  ['running', 'running'],
  ['restarting', 'restarting'],
  ['paused', 'paused'],
  ['exited', 'stopped'],
  ['created', 'created'],
  ['removing', 'removing'],
  ['dead', 'dead'],
]);
const HEALTH = new Set(['healthy', 'unhealthy', 'starting', 'none']);
const HEALTH_SUFFIXES = [
  ['(healthy)', 'healthy'],
  ['(unhealthy)', 'unhealthy'],
  ['(health: starting)', 'starting'],
];
const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
function healthOf(item) {
  const reported = isRecord(item.Health) ? item.Health.Status : undefined;
  if (HEALTH.has(reported)) return reported;
  const status = typeof item.Status === 'string' ? item.Status : '';
  return HEALTH_SUFFIXES.find(([suffix]) => status.endsWith(suffix))?.[1] ?? 'unreported';
}
/** Only ID, first name, state and health leave the host; excluded containers never do. */
export function selectState(input) {
  if (!Array.isArray(input)) throw new TypeError('Invalid Docker inventory');
  const containers = [];
  const seen = new Set();
  let truncated = false;
  let incomplete = false;
  for (const item of input) {
    const label = isRecord(item) && isRecord(item.Labels) ? item.Labels['homora.state'] : undefined;
    if (typeof label === 'string' && label.trim().toLowerCase() === 'false') continue;
    if (
      !isRecord(item) ||
      typeof item.Id !== 'string' ||
      !/^[a-f0-9]{64}$/.test(item.Id) ||
      seen.has(item.Id)
    ) {
      incomplete = true;
      continue;
    }
    if (containers.length >= 1000) {
      truncated = true;
      break;
    }
    seen.add(item.Id);
    const first = Array.isArray(item.Names) ? item.Names[0] : undefined;
    const name =
      (typeof first === 'string' ? first.replace(/^\//, '') : '').slice(0, 128) ||
      item.Id.slice(0, 12);
    const state = RUN_STATES.get(item.State) ?? 'unknown';
    containers.push({
      id: item.Id,
      name,
      state,
      ...(state === 'running' ? { health: healthOf(item) } : {}),
    });
  }
  return { version: 1, containers, truncated, incomplete };
}
async function listContainers(socketPath, path) {
  const req = http.request({ socketPath, path, method: 'GET', agent: false });
  const result = response(req, MAX_DOCKER_BYTES);
  req.end();
  return JSON.parse((await result).toString('utf8'));
}
export async function collect(socketPath) {
  return selectInventory(await listContainers(socketPath, '/containers/json'));
}
export async function collectState(socketPath) {
  return selectState(await listContainers(socketPath, '/containers/json?all=true'));
}
export async function publish(url, token, inventory, ca) {
  await post(url, '/docker-push/inventory', token, inventory, ca, 1024 * 1024);
}
export async function publishState(url, token, state, ca) {
  await post(url, '/docker-push/state', token, state, ca, 512 * 1024);
}
async function post(url, path, token, payload, ca, limit) {
  const target = new URL(url);
  if (
    target.protocol !== 'https:' ||
    target.username ||
    target.password ||
    target.pathname !== '/' ||
    target.search ||
    target.hash
  )
    throw new Error('Expected an HTTPS origin');
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('Invalid token');
  const body = JSON.stringify(payload);
  if (Buffer.byteLength(body) > limit) throw new Error('Inventory too large');
  const req = https.request(new URL(path, target), {
    method: 'POST',
    ca,
    agent: false,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'content-length': Buffer.byteLength(body),
    },
  });
  const result = response(req, 1024);
  req.end(body);
  await result;
}
async function main() {
  const origin = process.env.HOMORA_AGENT_ORIGIN;
  const tokenFile = process.env.HOMORA_AGENT_TOKEN_FILE;
  const socket = process.env.HOMORA_AGENT_DOCKER_SOCKET ?? '/var/run/docker.sock';
  if (!origin || !tokenFile)
    throw new Error('HOMORA_AGENT_ORIGIN and HOMORA_AGENT_TOKEN_FILE are required');
  const seconds = Number(process.env.HOMORA_AGENT_INTERVAL ?? '60');
  if (!Number.isInteger(seconds) || seconds < 30 || seconds > 240)
    throw new Error('Invalid interval');
  const ca = process.env.HOMORA_AGENT_CA_FILE
    ? readFileSync(process.env.HOMORA_AGENT_CA_FILE)
    : undefined;
  const share = process.env.HOMORA_AGENT_SHARE_STATE ?? 'false';
  if (share !== 'true' && share !== 'false') throw new Error('Invalid state sharing setting');
  const token = () => readFileSync(tokenFile, 'utf8').trim();
  for (;;) {
    try {
      await publish(origin, token(), await collect(socket), ca);
    } catch {
      console.error('Docker inventory publication failed; retrying.');
    }
    // Independent of the inventory: one failing never stops the other.
    if (share === 'true')
      try {
        await publishState(origin, token(), await collectState(socket), ca);
      } catch (error) {
        const status = /^HTTP \d{3}$/.exec(error?.message)?.[0];
        console.error(`Docker state publication failed${status ? ` (${status})` : ''}; retrying.`);
      }
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => {
    console.error('Invalid agent configuration.');
    process.exitCode = 1;
  });

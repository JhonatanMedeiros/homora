import http from 'node:http';
import { readResponse } from './response.js';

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

type Inventory = {
  containers: { Id: string; Names: string[]; Labels: Record<string, string> }[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** Only the ID, first name and discovery labels of labeled containers leave the host. */
export function selectInventory(input: unknown): Inventory {
  if (!Array.isArray(input) || input.length > 1000) throw new Error('Invalid Docker inventory');
  const containers: Inventory['containers'] = [];
  for (const item of input) {
    if (
      !isRecord(item) ||
      typeof item.Id !== 'string' ||
      !/^[a-f0-9]{64}$/u.test(item.Id) ||
      !Array.isArray(item.Names)
    )
      throw new Error('Invalid Docker inventory');
    const labels: Record<string, string> = {};
    for (const [key, value] of Object.entries(isRecord(item.Labels) ? item.Labels : {}))
      if (LABELS.has(key) && typeof value === 'string') labels[key] = value;
    if (!labels['homora.url'] && !labels['homepage.href']) continue;
    containers.push({ Id: item.Id, Names: item.Names.slice(0, 1) as string[], Labels: labels });
  }
  return { containers };
}

// The container state rules of `packages/widgets/src/docker-state.ts`, repeated because the
// widgets package is not part of the agent; shared fixtures test both.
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
] as const;
function healthOf(item: Record<string, unknown>) {
  const reported = isRecord(item.Health) ? item.Health.Status : undefined;
  if (typeof reported === 'string' && HEALTH.has(reported)) return reported;
  const status = typeof item.Status === 'string' ? item.Status : '';
  return HEALTH_SUFFIXES.find(([suffix]) => status.endsWith(suffix))?.[1] ?? 'unreported';
}

type ContainerState = { id: string; name: string; state: string; health?: string };

/** Only ID, first name, state and health leave the host; excluded containers never do. */
export function selectState(input: unknown) {
  if (!Array.isArray(input)) throw new TypeError('Invalid Docker inventory');
  const containers: ContainerState[] = [];
  const seen = new Set<string>();
  let truncated = false;
  let incomplete = false;
  for (const item of input) {
    const label = isRecord(item) && isRecord(item.Labels) ? item.Labels['homora.state'] : undefined;
    if (typeof label === 'string' && label.trim().toLowerCase() === 'false') continue;
    if (
      !isRecord(item) ||
      typeof item.Id !== 'string' ||
      !/^[a-f0-9]{64}$/u.test(item.Id) ||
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
    const first: unknown = Array.isArray(item.Names) ? item.Names[0] : undefined;
    const name =
      (typeof first === 'string' ? first.replace(/^\//u, '') : '').slice(0, 128) ||
      item.Id.slice(0, 12);
    const state = (typeof item.State === 'string' && RUN_STATES.get(item.State)) || 'unknown';
    containers.push({
      id: item.Id,
      name,
      state,
      ...(state === 'running' ? { health: healthOf(item) } : {}),
    });
  }
  return { version: 1 as const, containers, truncated, incomplete };
}

async function listContainers(socketPath: string, path: string): Promise<unknown> {
  const req = http.request({ socketPath, path, method: 'GET', agent: false });
  const result = readResponse(req, MAX_DOCKER_BYTES);
  req.end();
  return JSON.parse((await result).toString('utf8'));
}
export async function collect(socketPath: string) {
  return selectInventory(await listContainers(socketPath, '/containers/json'));
}
export async function collectState(socketPath: string) {
  return selectState(await listContainers(socketPath, '/containers/json?all=true'));
}

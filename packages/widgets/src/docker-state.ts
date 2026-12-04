import type { WidgetSource } from './index.js';

/**
 * Read-only Docker container state (ADR 0036). Runtime state and healthcheck are separate facts, and
 * the condition of a source is separate from both.
 */
export const dockerStateSource = {
  contract: 'homora:docker-containers',
  version: 1,
} as const satisfies WidgetSource;

export const dockerRunStates = [
  'running',
  'restarting',
  'paused',
  'stopped',
  'created',
  'removing',
  'dead',
  'unknown',
] as const;
export type DockerRunState = (typeof dockerRunStates)[number];

export const dockerHealthStates = [
  'healthy',
  'unhealthy',
  'starting',
  'none',
  'unreported',
] as const;
export type DockerHealth = (typeof dockerHealthStates)[number];

export type DockerContainerState = {
  id: string;
  name: string;
  state: DockerRunState;
  /** Present only while the container is running. */
  health?: DockerHealth;
};

export const DOCKER_STATE_MAX_CONTAINERS = 1000;
export const DOCKER_STATE_MAX_NAME = 128;
export const DOCKER_STATE_MAX_LIMIT = 50;
export const DOCKER_STATE_DEFAULT_LIMIT = 20;
/** A container with this label set to `false` never leaves its source. */
export const DOCKER_STATE_LABEL = 'homora.state';

export type DockerStateSnapshot = {
  containers: DockerContainerState[];
  /** More containers exist than the reading keeps. */
  truncated: boolean;
  /** At least one entry could not be understood, so the reading may be missing containers. */
  incomplete: boolean;
};

const runStates: Record<string, DockerRunState> = {
  running: 'running',
  restarting: 'restarting',
  paused: 'paused',
  exited: 'stopped',
  created: 'created',
  removing: 'removing',
  dead: 'dead',
};
// The daemon appends these to the human status of a running container that has a healthcheck.
const statusSuffixes: [string, DockerHealth][] = [
  ['(healthy)', 'healthy'],
  ['(unhealthy)', 'unhealthy'],
  ['(health: starting)', 'starting'],
];

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

function healthOf(item: Record<string, unknown>): DockerHealth {
  // `Health` exists from Engine API 1.52.
  const reported = record(item.Health)?.Status;
  if (
    reported === 'healthy' ||
    reported === 'unhealthy' ||
    reported === 'starting' ||
    reported === 'none'
  )
    return reported;
  const status = typeof item.Status === 'string' ? item.Status : '';
  return statusSuffixes.find(([suffix]) => status.endsWith(suffix))?.[1] ?? 'unreported';
}

/**
 * Reduces a `GET /containers/json?all=true` response to the contract. Everything else the daemon
 * sends (image, command, labels, ports, mounts, networks, status text) is dropped here.
 * `apps/agent/src/docker.ts` applies the same rules; shared fixtures test both.
 */
export function readDockerContainers(input: readonly unknown[]): DockerStateSnapshot {
  const containers: DockerContainerState[] = [];
  const seen = new Set<string>();
  let truncated = false;
  let incomplete = false;
  for (const entry of input) {
    const item = record(entry);
    if (item && record(item.Labels)?.[DOCKER_STATE_LABEL] !== undefined) {
      const value = record(item.Labels)?.[DOCKER_STATE_LABEL];
      if (typeof value === 'string' && value.trim().toLowerCase() === 'false') continue;
    }
    const id = typeof item?.Id === 'string' ? item.Id : '';
    if (!item || !/^[a-f0-9]{64}$/.test(id) || seen.has(id)) {
      incomplete = true;
      continue;
    }
    if (containers.length >= DOCKER_STATE_MAX_CONTAINERS) {
      truncated = true;
      break;
    }
    seen.add(id);
    const first = Array.isArray(item.Names) ? (item.Names as unknown[])[0] : undefined;
    // A dead container may have no name left.
    const name =
      (typeof first === 'string' ? first.replace(/^\//, '') : '').slice(0, DOCKER_STATE_MAX_NAME) ||
      id.slice(0, 12);
    const state =
      typeof item.State === 'string' && Object.hasOwn(runStates, item.State)
        ? runStates[item.State]!
        : 'unknown';
    containers.push({
      id,
      name,
      state,
      ...(state === 'running' ? { health: healthOf(item) } : {}),
    });
  }
  return { containers, truncated, incomplete };
}

export type DockerSourceStatus =
  | 'current'
  | 'stale'
  | 'unavailable'
  | 'never-received'
  | 'disabled'
  | 'missing';

export type DockerStateReading = {
  generatedAt: number;
  /** An empty name is the local source. */
  source: { name: string; status: DockerSourceStatus; readAt: number | null };
  /** Names of the sources with container state turned on; an empty name is the local source. */
  sources: string[];
  /** Counts exist only for a current reading. */
  counts: {
    total: number;
    states: Record<DockerRunState, number>;
    health: Record<DockerHealth, number>;
  } | null;
  attention: { items: DockerContainerState[]; total: number };
  /** Stopped and paused containers: listed apart because the intent is unknown. */
  inactive: { items: DockerContainerState[]; total: number };
  truncated: boolean;
  incomplete: boolean;
};

export function needsDockerAttention(container: DockerContainerState): boolean {
  return (
    container.state === 'restarting' ||
    container.state === 'dead' ||
    container.health === 'unhealthy'
  );
}

const byName = (a: DockerContainerState, b: DockerContainerState) =>
  a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en');

/** The bounded view of a snapshot. A stale reading keeps its lists but is not counted. */
export function summarizeDockerState(
  snapshot: DockerStateSnapshot | null,
  current: boolean,
  limit: number,
): Pick<DockerStateReading, 'counts' | 'attention' | 'inactive' | 'truncated' | 'incomplete'> {
  const containers = snapshot?.containers ?? [];
  const pick = (items: DockerContainerState[]) => ({
    items: [...items].sort(byName).slice(0, limit),
    total: items.length,
  });
  let counts: DockerStateReading['counts'] = null;
  if (snapshot && current) {
    counts = {
      total: containers.length,
      states: Object.fromEntries(dockerRunStates.map((key) => [key, 0])) as Record<
        DockerRunState,
        number
      >,
      health: Object.fromEntries(dockerHealthStates.map((key) => [key, 0])) as Record<
        DockerHealth,
        number
      >,
    };
    for (const item of containers) {
      counts.states[item.state] += 1;
      if (item.health) counts.health[item.health] += 1;
    }
  }
  return {
    counts,
    attention: pick(containers.filter((container) => needsDockerAttention(container))),
    inactive: pick(
      containers.filter((item) => item.state === 'stopped' || item.state === 'paused'),
    ),
    truncated: snapshot?.truncated ?? false,
    incomplete: snapshot?.incomplete ?? false,
  };
}

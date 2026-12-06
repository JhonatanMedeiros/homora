import { isObject, listOf } from './read-fields.js';

/** `GET /api/device/hosts`. */
export const DEVICE_HOSTS_PATH = '/api/device/hosts';

/** How many of each list travel at most. */
export const DEVICE_HOST_LIMIT = 50;
export const DEVICE_WORKLOAD_LIMIT = 100;

export const DEVICE_HOST_STATES = ['online', 'offline', 'unknown'] as const;
/** `stopped` is only about a guest that a card says it runs on. */
export const DEVICE_WORKLOAD_STATES = ['unhealthy', 'restarting', 'dead', 'stopped'] as const;
/** `stale`: the last reading is old. `waiting`: nothing was received yet. */
export const DEVICE_SOURCE_CONDITIONS = ['unavailable', 'stale', 'waiting'] as const;

/** Used and total bytes. */
export type DeviceUsage = { used: number; total: number };

export type DeviceHost = {
  name: string;
  /** Name of the connection that reports it. */
  source: string;
  status: (typeof DEVICE_HOST_STATES)[number];
  /** Fraction of the processor in use, from 0 to 1. Null when unknown, never zero instead. */
  cpu: number | null;
  memory: DeviceUsage | null;
  disk: DeviceUsage | null;
};

/** A container or virtual machine that needs attention. */
export type DeviceWorkload = {
  name: string;
  /** Name of the connection or Docker source; empty for the Docker of the Homora server. */
  source: string;
  state: (typeof DEVICE_WORKLOAD_STATES)[number];
};

/** A source whose current state is not known, so nothing from it counts as healthy. */
export type DeviceSourceProblem = {
  name: string;
  kind: 'hosts' | 'docker';
  condition: (typeof DEVICE_SOURCE_CONDITIONS)[number];
};

export type DeviceHosts = {
  version: 1;
  generatedAt: string;
  hosts: DeviceHost[];
  attention: DeviceWorkload[];
  /** More hosts or workloads exist than the answer carries. */
  truncated: boolean;
  problems: DeviceSourceProblem[];
};

const oneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  values.includes(value as T);

const readCpu = (value: unknown) =>
  typeof value === 'number' && value >= 0 && value <= 1 ? value : null;

function readUsage(value: unknown): DeviceUsage | null {
  if (!isObject(value)) return null;
  const { used, total } = value;
  return typeof used === 'number' && typeof total === 'number' && used >= 0 && total > 0
    ? { used, total }
    : null;
}

const readHost = (value: unknown): DeviceHost[] => {
  if (!isObject(value)) return [];
  const { name, source, status } = value;
  return typeof name === 'string' && typeof source === 'string' && oneOf(DEVICE_HOST_STATES, status)
    ? [
        {
          name,
          source,
          status,
          cpu: readCpu(value.cpu),
          memory: readUsage(value.memory),
          disk: readUsage(value.disk),
        },
      ]
    : [];
};

const readWorkload = (value: unknown): DeviceWorkload[] => {
  if (!isObject(value)) return [];
  const { name, source, state } = value;
  return typeof name === 'string' &&
    typeof source === 'string' &&
    oneOf(DEVICE_WORKLOAD_STATES, state)
    ? [{ name, source, state }]
    : [];
};

const readProblem = (value: unknown): DeviceSourceProblem[] => {
  if (!isObject(value)) return [];
  const { name, kind, condition } = value;
  return typeof name === 'string' &&
    (kind === 'hosts' || kind === 'docker') &&
    oneOf(DEVICE_SOURCE_CONDITIONS, condition)
    ? [{ name, kind, condition }]
    : [];
};

/** Returns null when the answer is not the expected contract. */
export function parseDeviceHosts(value: unknown): DeviceHosts | null {
  if (
    !isObject(value) ||
    value.version !== 1 ||
    typeof value.generatedAt !== 'string' ||
    // Missing lists must not read as "everything is fine".
    !Array.isArray(value.hosts) ||
    !Array.isArray(value.attention) ||
    !Array.isArray(value.problems)
  )
    return null;
  return {
    version: 1,
    generatedAt: value.generatedAt,
    hosts: listOf(value.hosts).flatMap((entry) => readHost(entry)),
    attention: listOf(value.attention).flatMap((entry) => readWorkload(entry)),
    truncated: value.truncated === true,
    problems: listOf(value.problems).flatMap((entry) => readProblem(entry)),
  };
}

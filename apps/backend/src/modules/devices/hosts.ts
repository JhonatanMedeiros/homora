import {
  DEVICE_HOST_LIMIT,
  DEVICE_WORKLOAD_LIMIT,
  type DeviceHosts,
  type DeviceSourceProblem,
  type DeviceWorkload,
} from '@homora/device-contract';
import { hasInventoryDomain, type HostInventoryData } from '@homora/integrations';
import { DOCKER_STATE_MAX_LIMIT, type DockerStateReading } from '@homora/widgets';
import type { HostLink } from '@homora/shared';
import type { Log } from '../../core/logger.js';

/** The apps give up after ten seconds, so a slow source is reported instead of awaited. */
const SOURCE_TIMEOUT_MS = 8_000;

type Connection = { id: number; name: string; type: string };

export type DeviceHostSources = {
  listConnections: () => Promise<readonly Connection[]>;
  inventory: (id: number) => Promise<unknown>;
  /** Cards that say which guest they run on. */
  links: () => Map<number, HostLink>;
  /** Whether Docker container state is on for any source. */
  dockerEnabled: () => boolean;
  /** An empty name is the Docker of this server. */
  readDocker: (name: string, limit: number) => Promise<DockerStateReading>;
};

export function createDeviceHosts(
  sources: DeviceHostSources,
  log: Pick<Log, 'warn'>,
  timeoutMs: number = SOURCE_TIMEOUT_MS,
) {
  const hostConnections = async () =>
    (await sources.listConnections()).filter((item) => hasInventoryDomain(item.type, 'hosts'));

  async function within<T>(work: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Source timed out')), timeoutMs);
    });
    try {
      return await Promise.race([work, late]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function fromConnections() {
    const links = [...sources.links().values()];
    const read = (await hostConnections()).map(async (connection) => {
      try {
        const answer = (await within(sources.inventory(connection.id))) as {
          data: HostInventoryData;
        } | null;
        if (!answer || typeof answer !== 'object') throw new Error('No inventory');
        const { nodes, guests } = answer.data;
        return {
          hosts: nodes.map((node) => ({
            name: node.name,
            source: connection.name,
            status: node.status,
            cpu: node.metrics?.cpu ?? null,
            memory: node.metrics?.memory ?? null,
            disk: node.metrics?.disk ?? null,
          })),
          // A stopped guest may be meant to be; one that a card runs on is expected to be up.
          attention: guests
            .filter(
              (guest) =>
                guest.status === 'stopped' &&
                links.some(
                  (link) =>
                    link.connectionId === connection.id &&
                    link.type === guest.type &&
                    link.vmid === guest.vmid,
                ),
            )
            .map((guest): DeviceWorkload => ({
              name: guest.name || String(guest.vmid),
              source: connection.name,
              state: 'stopped',
            })),
          problems: [] as DeviceSourceProblem[],
        };
      } catch (error) {
        log.warn(
          { err: error, connection: connection.id, integration: connection.type },
          'device hosts: integration inventory unavailable',
        );
        const problem: DeviceSourceProblem = {
          name: connection.name,
          kind: 'hosts',
          condition: 'unavailable',
        };
        return { hosts: [], attention: [], problems: [problem] };
      }
    });
    return Promise.all(read);
  }

  async function fromDocker() {
    if (!sources.dockerEnabled()) return [];
    const readOne = async (name: string, reading?: Promise<DockerStateReading>) => {
      try {
        const { source, attention } = await (reading ??
          within(sources.readDocker(name, DOCKER_STATE_MAX_LIMIT)));
        if (source.status === 'disabled' || source.status === 'missing') return null;
        if (source.status !== 'current') {
          const problem: DeviceSourceProblem = {
            name,
            kind: 'docker',
            condition: source.status === 'never-received' ? 'waiting' : source.status,
          };
          // Old readings say nothing about now.
          return { hosts: [], attention: [], problems: [problem], truncated: false };
        }
        return {
          hosts: [],
          attention: attention.items.map((item): DeviceWorkload => ({
            name: item.name,
            source: name,
            state: item.state === 'restarting' || item.state === 'dead' ? item.state : 'unhealthy',
          })),
          problems: [] as DeviceSourceProblem[],
          truncated: attention.total > attention.items.length,
        };
      } catch (error) {
        log.warn({ err: error }, 'device hosts: container state unavailable');
        const problem: DeviceSourceProblem = { name, kind: 'docker', condition: 'unavailable' };
        return { hosts: [], attention: [], problems: [problem], truncated: false };
      }
    };
    // Any reading names the sources that are on; the one of this server is read only once.
    const local = within(sources.readDocker('', DOCKER_STATE_MAX_LIMIT));
    let names: string[];
    try {
      names = (await local).sources;
    } catch {
      return [await readOne('', local)];
    }
    return Promise.all(names.map((name) => readOne(name, name === '' ? local : undefined)));
  }

  return {
    /** Whether the apps should offer the section at all. */
    async available() {
      return sources.dockerEnabled() || (await hostConnections()).length > 0;
    },
    async read(now: number = Date.now()): Promise<DeviceHosts> {
      const [connected, docker] = await Promise.all([fromConnections(), fromDocker()]);
      const containers = docker.filter((item) => item !== null);
      const all = [...connected, ...containers];
      const hosts = all.flatMap((item) => item.hosts);
      const attention = [...containers, ...connected].flatMap((item) => item.attention);
      return {
        version: 1,
        generatedAt: new Date(now).toISOString(),
        hosts: hosts.slice(0, DEVICE_HOST_LIMIT),
        attention: attention.slice(0, DEVICE_WORKLOAD_LIMIT),
        truncated:
          hosts.length > DEVICE_HOST_LIMIT ||
          attention.length > DEVICE_WORKLOAD_LIMIT ||
          containers.some((item) => item.truncated),
        problems: all.flatMap((item) => item.problems),
      };
    },
  };
}

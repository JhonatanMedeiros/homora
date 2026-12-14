/**
 * What the connected sources list right now, reduced to identity, name and the one hardware fact a
 * source can state. Utilization percentages are neither specifications nor power.
 */
import { z } from 'zod';
import type { SuggestionSource } from '@homora/contracts';

type Connection = { id: number; name: string; provider: string; kind: 'hosts' | 'systems' };

export type SuggestionConnections = {
  suggestionSources: () => Promise<readonly Connection[]>;
  inventoryData: (id: number) => Promise<unknown>;
  systemsData: (id: number) => Promise<unknown>;
};

export type SourceItem = {
  externalId: string;
  label: string;
  nature: 'node' | 'guest' | 'system';
  state: string;
  memoryBytes: number | null;
};

export type SourceReading = {
  connectionId: number;
  name: string;
  provider: string;
  state: SuggestionSource['state'];
  items: SourceItem[];
};

const label = z.string().max(200);
const hosts = z.object({
  nodes: z.array(
    z.object({
      name: label.min(1),
      status: z.string(),
      metrics: z.object({ memory: z.object({ total: z.number() }).optional() }).optional(),
    }),
  ),
  guests: z.array(
    z.object({
      vmid: z.number(),
      name: label,
      type: z.string().max(10),
      status: z.string(),
    }),
  ),
});
const systems = z.array(z.object({ id: label.min(1), name: label.min(1), state: z.string() }));

function hostItems(data: unknown): SourceItem[] {
  const { nodes, guests } = hosts.parse(data);
  return [
    ...nodes.map((node) => ({
      externalId: `node:${node.name}`,
      label: node.name,
      nature: 'node' as const,
      state: node.status,
      memoryBytes: node.metrics?.memory?.total ?? null,
    })),
    ...guests.map((guest) => ({
      // Guest ids are unique in the whole cluster and survive moves between nodes.
      externalId: `${guest.type}:${guest.vmid}`,
      label: guest.name || `${guest.type} ${guest.vmid}`,
      nature: 'guest' as const,
      state: guest.status,
      memoryBytes: null,
    })),
  ];
}

const systemItems = (data: unknown): SourceItem[] =>
  systems.parse(data).map((system) => ({
    externalId: system.id,
    label: system.name,
    nature: 'system' as const,
    state: system.state,
    memoryBytes: null,
  }));

async function read(
  connections: SuggestionConnections,
  connection: Connection,
): Promise<SourceReading> {
  const { id, name, provider, kind } = connection;
  const base = { connectionId: id, name, provider };
  try {
    const items =
      kind === 'hosts'
        ? hostItems(await connections.inventoryData(id))
        : systemItems(await connections.systemsData(id));
    const unique = [...new Map(items.map((item) => [item.externalId, item])).values()];
    return { ...base, state: unique.length > 0 ? 'ok' : 'empty', items: unique };
  } catch {
    // Unreachable, refused and unreadable look the same here, and none of them removes anything.
    return { ...base, state: 'offline', items: [] };
  }
}

export async function readSources(connections: SuggestionConnections, only?: number) {
  const wanted = (await connections.suggestionSources()).filter(
    (connection) => only === undefined || connection.id === only,
  );
  return Promise.all(wanted.map((connection) => read(connections, connection)));
}

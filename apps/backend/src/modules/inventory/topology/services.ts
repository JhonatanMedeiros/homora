/**
 * Which service needs which, and which equipment each is linked to. Both are the records the
 * service map and the inventory already keep; the topology adds none of its own.
 */
import type { DatabaseSync } from 'node:sqlite';
import {
  inventoryMonitorLinks,
  monitors,
  serviceDependencies,
  services,
  syncDatabase,
} from '@homora/db';
import type { DeviceSummaryRow } from '../devices/index.js';
import type { MonitorStates } from '../monitor-links.js';
import { cyclicEdges } from './cycles.js';
import { assetNode, bare, type Assets, type Graph } from './graph.js';

const serviceNodeId = (id: number) => `service:${id}`;

export function servicesView(
  graph: Graph,
  db: DatabaseSync,
  assets: Assets,
  summaries: readonly DeviceSummaryRow[],
  states: MonitorStates,
) {
  const store = syncDatabase(db);
  const current = states();
  const names = new Map(
    store
      .select({ id: monitors.id, name: monitors.name })
      .from(monitors)
      .all()
      .map((row) => [row.id, row.name]),
  );
  const cards = new Set(
    store
      .select({ id: services.id })
      .from(services)
      .all()
      .map((row) => row.id),
  );
  const node = (id: number) =>
    graph.node(serviceNodeId(id), () => {
      const state = current.get(id);
      const status = state?.status ?? 'unknown';
      return {
        ...bare,
        kind: 'service',
        name: names.get(id)!,
        // A probe that is not a card has no page of its own.
        serviceId: cards.has(id) ? id : null,
        status: state?.stale
          ? 'stale'
          : status === 'available'
            ? 'online'
            : status === 'unavailable'
              ? 'offline'
              : 'unknown',
      };
    });
  for (const id of cards) node(id);

  for (const row of store.select().from(serviceDependencies).all())
    graph.link({
      id: `dependency:${row.serviceId}:${row.dependsOnId}`,
      from: node(row.serviceId).id,
      to: node(row.dependsOnId).id,
      kind: 'depends-on',
      origin: 'service-record',
      confirmation: 'confirmed',
      since: row.createdAt,
    });
  const devices = new Map(summaries.map((item) => [item.assetId, item]));
  for (const row of store.select().from(inventoryMonitorLinks).all()) {
    const from = assetNode(graph, assets, devices, row.assetId);
    if (!from) continue;
    graph.link({
      id: `monitor:${row.assetId}:${row.monitorId}`,
      from: from.id,
      to: node(row.monitorId).id,
      kind: 'linked-service',
      origin: 'service-record',
      confirmation: 'confirmed',
    });
  }
  // Refused when recorded, but a restored or imported database is not trusted to have none.
  for (const link of cyclicEdges(graph.links)) link.conflicts.push('loop');
}

import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  knowledgeIncidentContext,
  monitors,
  serviceDependencies,
  serviceIncidents,
  services,
  syncDatabase,
} from '@homora/db';
import { monitorUid } from './identity.js';

/** The machine a monitor runs on when that is recorded, else the host it is checked at. */
function hostKeyOf(db: DatabaseSync, monitorId: number): string | null {
  const row = syncDatabase(db)
    .select({
      connectionId: services.hostConnectionId,
      node: services.hostNode,
      vmid: services.hostVmid,
      checkUrl: monitors.checkUrl,
      url: services.url,
    })
    .from(monitors)
    .leftJoin(services, eq(services.id, monitors.id))
    .where(eq(monitors.id, monitorId))
    .get();
  if (!row) return null;
  if (row.connectionId !== null && row.node !== null)
    return `link:${row.connectionId}:${row.node}:${row.vmid ?? ''}`;
  const address = row.checkUrl ?? row.url;
  if (!address) return null;
  try {
    const { hostname } = new URL(address);
    return hostname ? `address:${hostname.toLowerCase()}` : null;
  } catch {
    return null;
  }
}

/** Remembers the topology around an incident as it opens. A second call keeps the first. */
export function captureIncidentContext(db: DatabaseSync, incidentId: number) {
  const store = syncDatabase(db);
  const incident = store
    .select({ monitorId: serviceIncidents.serviceId })
    .from(serviceIncidents)
    .where(eq(serviceIncidents.id, incidentId))
    .get();
  if (!incident) return;
  const dependencies = store
    .select({ id: serviceDependencies.dependsOnId })
    .from(serviceDependencies)
    .where(eq(serviceDependencies.serviceId, incident.monitorId))
    .orderBy(asc(serviceDependencies.dependsOnId))
    .limit(50)
    .all()
    .map(({ id }) => monitorUid(db, id));
  store
    .insert(knowledgeIncidentContext)
    .values({
      incidentId,
      hostKey: hostKeyOf(db, incident.monitorId),
      dependencies: JSON.stringify(dependencies),
    })
    .onConflictDoNothing()
    .run();
}

/** Empty for an incident that opened before the topology was recorded. */
export function incidentContext(db: DatabaseSync, incidentId: number) {
  const row = syncDatabase(db)
    .select()
    .from(knowledgeIncidentContext)
    .where(eq(knowledgeIncidentContext.incidentId, incidentId))
    .get();
  return {
    hostKey: row?.hostKey ?? null,
    dependencies: row ? z.array(z.string()).parse(JSON.parse(row.dependencies)) : [],
  };
}

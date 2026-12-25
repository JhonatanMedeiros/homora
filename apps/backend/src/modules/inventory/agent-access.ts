/** What an agent identity may see of the inventory, read from its current scopes. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, inArray, isNull, notInArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  agentIdentities,
  inventoryAssets,
  inventoryDevices,
  monitors,
  services,
  syncDatabase,
} from '@homora/db';

/** A monitor is visible through the scope that already lists it: its card, or the probes. */
export function monitorScope(db: DatabaseSync, monitorId: number) {
  const found = syncDatabase(db)
    .select({ card: services.id })
    .from(monitors)
    .leftJoin(services, eq(services.id, monitors.id))
    .where(eq(monitors.id, monitorId))
    .get();
  if (!found) return null;
  return found.card === null ? 'probes:read' : 'services:read';
}

/** The scopes the identity holds now; a revoked one holds none. */
export function agentScopes(db: DatabaseSync, agentId: string): ReadonlySet<string> {
  const row = syncDatabase(db)
    .select({ scopes: agentIdentities.scopes })
    .from(agentIdentities)
    .where(and(eq(agentIdentities.id, agentId), isNull(agentIdentities.revokedAt)))
    .get();
  return new Set(z.array(z.string()).parse(JSON.parse(row?.scopes ?? '[]')));
}

/**
 * A record registered as a network device names somebody's phone or laptop, so agents do not read
 * or change it (ADR 0074). Equipment that only gained a network profile stays visible.
 */
export const agentVisible = (db: DatabaseSync) =>
  notInArray(
    inventoryAssets.id,
    syncDatabase(db)
      .select({ id: inventoryDevices.assetId })
      .from(inventoryDevices)
      .where(eq(inventoryDevices.origin, 'device')),
  );

/** Of these references, the ones an agent with inventory access could open. */
export function agentVisibleRefs(db: DatabaseSync, refs: readonly string[]): ReadonlySet<string> {
  if (refs.length === 0) return new Set();
  const rows = syncDatabase(db)
    .select({ uid: inventoryAssets.uid })
    .from(inventoryAssets)
    .where(
      and(
        inArray(inventoryAssets.uid, [...refs]),
        isNull(inventoryAssets.archivedAt),
        agentVisible(db),
      ),
    )
    .all();
  return new Set(rows.map((row) => row.uid));
}

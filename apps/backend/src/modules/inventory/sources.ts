/** The approved sources of a record: where its data was seen, never a source of authority. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import type { AssetSource } from '@homora/contracts';
import { integrationInstances, inventorySourceLinks, syncDatabase } from '@homora/db';
import { assetRow } from './lookups.js';

const links = inventorySourceLinks;

export function assetSources(db: DatabaseSync, uid: string): AssetSource[] {
  const asset = assetRow(db, uid);
  return syncDatabase(db)
    .select({
      connectionId: links.connectionId,
      connectionName: integrationInstances.name,
      provider: links.provider,
      externalId: links.externalId,
      label: links.label,
      observedAt: links.observedAt,
      approvedAt: links.approvedAt,
      staleAt: links.staleAt,
    })
    .from(links)
    .innerJoin(integrationInstances, eq(integrationInstances.id, links.connectionId))
    .where(eq(links.assetId, asset.id))
    .orderBy(integrationInstances.name, links.externalId)
    .all()
    .map((row) => ({
      connectionId: row.connectionId,
      connectionName: row.connectionName,
      provider: row.provider,
      externalId: row.externalId,
      label: row.label,
      observedAt: row.observedAt,
      approvedAt: row.approvedAt,
      stale: row.staleAt !== null,
    }));
}

export function unlinkSource(
  db: DatabaseSync,
  uid: string,
  input: { connectionId: number; externalId: string },
) {
  const asset = assetRow(db, uid);
  syncDatabase(db)
    .delete(links)
    .where(
      and(
        eq(links.assetId, asset.id),
        eq(links.connectionId, input.connectionId),
        eq(links.externalId, input.externalId),
      ),
    )
    .run();
}

/** An edited connection may now point somewhere else, so its links ask to be reviewed. */
export function markSourcesStale(db: DatabaseSync, connectionId: number) {
  syncDatabase(db)
    .update(links)
    .set({ staleAt: Date.now() })
    .where(eq(links.connectionId, connectionId))
    .run();
}

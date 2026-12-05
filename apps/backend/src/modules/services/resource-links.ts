import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { integrationResourceLinks, syncDatabase, type SyncDatabase } from '@homora/db';
import { createServiceStore } from './service-store.js';
import { hasInventoryDomain, type ResourceType, type ResourceLink } from '@homora/integrations';

export class ResourceLinkError extends Error {
  readonly code: 'service-not-found' | 'integration-not-found' | 'invalid-data';
  constructor(code: 'service-not-found' | 'integration-not-found' | 'invalid-data') {
    super(code);
    this.code = code;
    this.name = 'ResourceLinkError';
  }
}

export type ResourceLinkInput = {
  integrationId: number;
  resourceUuid: string;
  resourceType: ResourceType;
  name: string;
  url: string | null;
};

const toLink = (row: typeof integrationResourceLinks.$inferSelect): ResourceLink => ({
  id: row.id,
  serviceId: row.serviceId,
  integrationId: row.integrationId,
  resourceUuid: row.resourceUuid,
  resourceType: row.resourceType === 'service' ? 'service' : 'application',
  seenName: row.seenName,
  seenUrl: row.seenUrl,
});

/** The link this transaction just wrote. */
function savedLink(db: SyncDatabase, serviceId: number) {
  const saved = db
    .select()
    .from(integrationResourceLinks)
    .where(eq(integrationResourceLinks.serviceId, serviceId))
    .get();
  if (!saved) throw new Error('A saved link could not be read back.');
  return toLink(saved);
}

/**
 * Links between cards and external resources, keyed by connection and resource UUID, never by name.
 * Homora's own data: nothing here calls external services. `seenName`/`seenUrl` hold what the user last
 * reviewed, so a later change in the external service is flagged and never applied to the card automatically.
 * A card has one link; setting it again is how the user accepts a reviewed change.
 */
export function createResourceLinks(sqlite: DatabaseSync, now: () => number = Date.now) {
  const db = syncDatabase(sqlite);
  return {
    list(): ResourceLink[] {
      return db
        .select()
        .from(integrationResourceLinks)
        .orderBy(asc(integrationResourceLinks.id))
        .all()
        .map((row) => toLink(row));
    },
    set(serviceId: number, input: ResourceLinkInput): ResourceLink {
      if (!sqlite.prepare('SELECT id FROM services WHERE id=?').get(serviceId))
        throw new ResourceLinkError('service-not-found');
      const type = createServiceStore(sqlite).connectionType(input.integrationId);
      if (!type) throw new ResourceLinkError('integration-not-found');
      if (!hasInventoryDomain(type, 'resources')) throw new ResourceLinkError('invalid-data');
      sqlite
        .prepare(
          `INSERT INTO integration_resource_links
             (service_id, integration_id, resource_uuid, resource_type, seen_name, seen_url, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(service_id) DO UPDATE SET
             integration_id=excluded.integration_id, resource_uuid=excluded.resource_uuid,
             resource_type=excluded.resource_type, seen_name=excluded.seen_name,
             seen_url=excluded.seen_url`,
        )
        .run(
          serviceId,
          input.integrationId,
          input.resourceUuid,
          input.resourceType,
          input.name,
          input.url,
          now(),
        );
      return savedLink(db, serviceId);
    },
    remove(serviceId: number): boolean {
      return (
        sqlite.prepare('DELETE FROM integration_resource_links WHERE service_id=?').run(serviceId)
          .changes > 0
      );
    },
  };
}

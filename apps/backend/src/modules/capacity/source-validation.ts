import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { dockerPushSources, integrationInstances, syncDatabase } from '@homora/db';
import { hasInventoryDomain } from '@homora/integrations';

/** Only live agent sources or integrations with host inventory can be selected. */
export function capacitySourceExists(
  sqlite: DatabaseSync,
  kind: 'agent' | 'integration-host',
  sourceId: string,
  expectedType?: string,
): boolean {
  const db = syncDatabase(sqlite);
  if (kind === 'agent')
    return (
      db
        .select({ id: dockerPushSources.id })
        .from(dockerPushSources)
        .where(and(eq(dockerPushSources.id, sourceId), eq(dockerPushSources.revoked, false)))
        .get() !== undefined
    );
  const id = Number(sourceId);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== sourceId) return false;
  const connection = db
    .select({ type: integrationInstances.type })
    .from(integrationInstances)
    .where(eq(integrationInstances.id, id))
    .get();
  return Boolean(
    connection &&
    (!expectedType || connection.type === expectedType) &&
    hasInventoryDomain(connection.type, 'hosts'),
  );
}

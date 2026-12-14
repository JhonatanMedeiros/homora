import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import type { KnowledgeAuthor } from '@homora/contracts';
import { agentIdentities, syncDatabase, user } from '@homora/db';

/** Turns a stored `user:<id>` or `agent:<id>` into who it is, without exposing the id. */
export function authorOf(db: DatabaseSync, stored: string): KnowledgeAuthor {
  const kind = stored.startsWith('agent:') ? 'agent' : 'user';
  const table = kind === 'agent' ? agentIdentities : user;
  const id = stored.slice(stored.indexOf(':') + 1);
  const row = syncDatabase(db)
    .select({ name: table.name })
    .from(table)
    .where(eq(table.id, id))
    .get();
  return { kind, name: row?.name ?? null };
}

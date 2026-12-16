import type { DatabaseSync } from 'node:sqlite';
import type { FastifyRequest } from 'fastify';
import { auditEvents, syncDatabase } from '@homora/db';
import type { createAuth } from '../auth/index.js';
import { createCapacityStore } from './storage/index.js';

/** Shared per-request identity and transactional audit for capacity settings. */
export function createCapacityRouteContext(
  sqlite: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
) {
  const db = syncDatabase(sqlite);
  const store = createCapacityStore(sqlite);
  async function actor(request: FastifyRequest) {
    const session = await auth.session(request.headers);
    return session ? `user:${session.userId}` : null;
  }
  function audit(who: string, action: string, id: string, at: number, ipAddress: string) {
    db.insert(auditEvents)
      .values({
        actor: who,
        action,
        result: 'ok',
        createdAt: at,
        detail: id,
        ipAddress: ipAddress.slice(0, 64),
      })
      .run();
  }
  return { db, store, actor, audit, sqlite };
}

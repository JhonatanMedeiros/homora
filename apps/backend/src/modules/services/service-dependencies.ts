import type { DatabaseSync } from 'node:sqlite';
import { asc, count, eq, sql } from 'drizzle-orm';
import { serviceDependencies, syncDatabase } from '@homora/db';
import { MAX_DEPENDENCIES_PER_SERVICE, type Dependency } from '@homora/shared';

export { MAX_DEPENDENCIES_PER_SERVICE, type Dependency };

export class DependencyError extends Error {
  readonly code: 'service-not-found' | 'dependency-self' | 'dependency-cycle' | 'dependency-limit';
  constructor(
    code: 'service-not-found' | 'dependency-self' | 'dependency-cycle' | 'dependency-limit',
  ) {
    super(code);
    this.code = code;
    this.name = 'DependencyError';
  }
}

/**
 * Manual "service A depends on service B" records. Homora's own data: nothing here reads or
 * writes to external systems. A new edge is rejected when it would close a cycle, so the stored graph is
 * always acyclic and traversals terminate (they still keep a visited set).
 */
export function createServiceDependencies(sqlite: DatabaseSync) {
  const exists = (id: number) =>
    Boolean(sqlite.prepare('SELECT id FROM monitors WHERE id=?').get(id));
  const db = syncDatabase(sqlite);
  // Read once per visited service during a cycle check, so it is prepared once.
  const dependsOn = db
    .select({ id: serviceDependencies.dependsOnId })
    .from(serviceDependencies)
    .where(eq(serviceDependencies.serviceId, sql.placeholder('id')))
    .prepare();
  /** True when `from` already depends on `target`, directly or through other services. */
  function reaches(from: number, target: number) {
    const seen = new Set<number>();
    const stack = [from];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current === target) return true;
      if (seen.has(current)) continue;
      seen.add(current);
      for (const row of dependsOn.all({ id: current })) stack.push(row.id);
    }
    return false;
  }
  /** Returns false when the record already existed. Runs inside the caller's transaction. */
  function insert(serviceId: number, dependsOnId: number): boolean {
    if (serviceId === dependsOnId) throw new DependencyError('dependency-self');
    if (!exists(serviceId) || !exists(dependsOnId)) throw new DependencyError('service-not-found');
    if (
      sqlite
        .prepare('SELECT 1 FROM service_dependencies WHERE service_id=? AND depends_on_id=?')
        .get(serviceId, dependsOnId)
    )
      return false;
    const existing =
      db
        .select({ n: count() })
        .from(serviceDependencies)
        .where(eq(serviceDependencies.serviceId, serviceId))
        .get()?.n ?? 0;
    if (existing >= MAX_DEPENDENCIES_PER_SERVICE) throw new DependencyError('dependency-limit');
    if (reaches(dependsOnId, serviceId)) throw new DependencyError('dependency-cycle');
    sqlite
      .prepare(
        'INSERT INTO service_dependencies(service_id,depends_on_id,created_at) VALUES(?,?,?)',
      )
      .run(serviceId, dependsOnId, Date.now());
    return true;
  }
  return {
    insert,
    list(): Dependency[] {
      return db
        .select({
          serviceId: serviceDependencies.serviceId,
          dependsOnId: serviceDependencies.dependsOnId,
        })
        .from(serviceDependencies)
        .orderBy(asc(serviceDependencies.serviceId), asc(serviceDependencies.dependsOnId))
        .all();
    },
    /** Returns false when the record already existed. */
    add(serviceId: number, dependsOnId: number): boolean {
      if (serviceId === dependsOnId) throw new DependencyError('dependency-self');
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const created = insert(serviceId, dependsOnId);
        sqlite.exec('COMMIT');
        return created;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    remove(serviceId: number, dependsOnId: number): boolean {
      return (
        sqlite
          .prepare('DELETE FROM service_dependencies WHERE service_id=? AND depends_on_id=?')
          .run(serviceId, dependsOnId).changes > 0
      );
    },
  };
}

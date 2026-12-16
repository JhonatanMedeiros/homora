import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, lte, max, sql } from 'drizzle-orm';
import { auditEvents, serviceProposals, syncDatabase } from '@homora/db';
import type { createServiceConfiguration } from '../../services/index.js';
import { isIndependentChange, managedChangeSchema } from './managed-proposals.js';
import type { StaleReason } from './proposal-refresh.js';

type Configuration = ReturnType<typeof createServiceConfiguration>;

/** Proposal listing, expiration, staleness, and author-owned read/withdraw operations. */
export function createProposalQueries({
  sqlite,
  configuration,
  configHash,
  managedBaseHash,
  staleReason,
}: {
  sqlite: DatabaseSync;
  configuration: Configuration;
  configHash: () => string;
  managedBaseHash: (change?: import('./managed-proposals.js').ManagedChange) => string;
  staleReason: (decoded: Record<string, unknown>, batchId: string | null) => StaleReason;
}) {
  const db = syncDatabase(sqlite);
  function list() {
    const now = Date.now();
    const expired = db
      .select({ id: serviceProposals.id, author_id: serviceProposals.authorId })
      .from(serviceProposals)
      .where(and(eq(serviceProposals.state, 'pending'), lte(serviceProposals.expiresAt, now)))
      .all();
    for (const proposal of expired) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const changed = sqlite
          .prepare(
            "UPDATE service_proposals SET state='expired',reviewed_at=? WHERE id=? AND state='pending' AND expires_at<=?",
          )
          .run(now, proposal.id, now);
        if (changed.changes)
          sqlite
            .prepare(
              'INSERT INTO audit_events(actor,action,proposal_id,result,created_at) VALUES(?,?,?,?,?)',
            )
            .run(proposal.author_id, 'expiry', proposal.id, 'expired', now);
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
    const lastRefresh = db
      .select({ at: max(auditEvents.createdAt) })
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.proposalId, serviceProposals.id),
          eq(auditEvents.action, 'proposal-refresh'),
        ),
      );
    const rows = db
      .select({
        id: serviceProposals.id,
        author: serviceProposals.authorId,
        diff: serviceProposals.diff,
        baseHash: serviceProposals.baseHash,
        baseVersion: serviceProposals.baseVersion,
        expiresAt: serviceProposals.expiresAt,
        state: serviceProposals.state,
        createdAt: serviceProposals.createdAt,
        reviewedAt: serviceProposals.reviewedAt,
        reviewer: serviceProposals.reviewer,
        batchId: serviceProposals.batchId,
        refreshedAt: sql<number | null>`(${lastRefresh})`,
      })
      .from(serviceProposals)
      .orderBy(desc(serviceProposals.createdAt))
      .all();
    const nonPendingBatches = new Set<string>();
    for (const row of rows) {
      if (row.batchId && row.state !== 'pending') nonPendingBatches.add(row.batchId);
    }
    // The reviewer is an account id: the browser only needs to know whether a policy applied it.
    const listed = rows.map(({ reviewer, ...row }) =>
      Object.assign(row, { autoApproved: reviewer?.startsWith('policy:') ?? false }),
    );
    return listed.map((proposal) => {
      if (proposal.state !== 'pending') return proposal;
      const decoded = JSON.parse(proposal.diff) as Record<string, unknown>;
      if (decoded.kind === 'agent') return proposal;
      const managed = decoded.kind === 'managed' ? managedChangeSchema.parse(decoded.change) : null;
      const incomplete = Boolean(proposal.batchId && nonPendingBatches.has(proposal.batchId));
      const stale =
        incomplete ||
        (proposal.baseVersion !== configuration.version() &&
          !isIndependentChange(managed ?? undefined)) ||
        proposal.baseHash !== (managed ? managedBaseHash(managed) : configHash());
      if (!stale) return proposal;
      const reason = incomplete ? 'batch' : staleReason(decoded, proposal.batchId);
      return Object.assign({}, proposal, { state: 'stale', staleReason: reason });
    });
  }

  function listOwn(authorId: string) {
    const now = Date.now();
    return sqlite
      .prepare(
        `SELECT id,diff,CASE WHEN state='pending' AND expires_at<=? THEN 'expired' ELSE state END AS state,
                expires_at AS expiresAt,created_at AS createdAt,reviewed_at AS reviewedAt,batch_id AS batchId
         FROM service_proposals WHERE author_id=? ORDER BY created_at DESC LIMIT 200`,
      )
      .all(now, authorId);
  }

  function getOwn(authorId: string, id: string) {
    return sqlite
      .prepare(
        `SELECT id,diff,CASE WHEN state='pending' AND expires_at<=? THEN 'expired' ELSE state END AS state,
                expires_at AS expiresAt,created_at AS createdAt,reviewed_at AS reviewedAt,batch_id AS batchId
         FROM service_proposals WHERE author_id=? AND id=?`,
      )
      .get(Date.now(), authorId, id);
  }

  function withdraw(authorId: string, id: string) {
    return configuration.transaction(() => {
      const now = Date.now();
      const changed = sqlite
        .prepare(
          "UPDATE service_proposals SET state='withdrawn',reviewed_at=? WHERE id=? AND author_id=? AND state='pending' AND expires_at>?",
        )
        .run(now, id, authorId, now);
      if (!changed.changes) throw new Error('Proposal unavailable');
      sqlite
        .prepare(
          'INSERT INTO audit_events(actor,action,proposal_id,result,created_at) VALUES(?,?,?,?,?)',
        )
        .run(authorId, 'withdraw', id, 'withdrawn', now);
      return { id, state: 'withdrawn' };
    });
  }

  return { list, listOwn, getOwn, withdraw };
}

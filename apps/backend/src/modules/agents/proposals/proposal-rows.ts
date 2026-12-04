import type { DatabaseSync } from 'node:sqlite';
import { and, eq, gt, gte, sql } from 'drizzle-orm';
import { serviceProposals, syncDatabase } from '@homora/db';

/** Proposals as review, refresh and batches read them (column names as stored). */
export const proposalRows = (sqlite: DatabaseSync) =>
  syncDatabase(sqlite)
    .select({
      id: serviceProposals.id,
      author_id: serviceProposals.authorId,
      diff: serviceProposals.diff,
      base_hash: serviceProposals.baseHash,
      base_version: serviceProposals.baseVersion,
      expires_at: serviceProposals.expiresAt,
      state: serviceProposals.state,
      batch_id: serviceProposals.batchId,
    })
    .from(serviceProposals);

export type ProposalRow = ReturnType<ReturnType<typeof proposalRows>['all']>[number];

export const proposalById = (sqlite: DatabaseSync, id: string) =>
  proposalRows(sqlite).where(eq(serviceProposals.id, id)).get();

/** The proposals of a batch, in the order they were created. */
export const proposalsOfBatch = (sqlite: DatabaseSync, batchId: string) =>
  proposalRows(sqlite)
    .where(eq(serviceProposals.batchId, batchId))
    .orderBy(sql`rowid`)
    .all();

/** Ids of the proposals `reviewer` rejected since `since` that have not expired at `now`. */
export const recentlyRejected = (
  sqlite: DatabaseSync,
  target: { batchId: string } | { id: string },
  reviewer: string,
  since: number,
  now: number,
) =>
  syncDatabase(sqlite)
    .select({ id: serviceProposals.id })
    .from(serviceProposals)
    .where(
      and(
        'batchId' in target
          ? eq(serviceProposals.batchId, target.batchId)
          : eq(serviceProposals.id, target.id),
        eq(serviceProposals.state, 'rejected'),
        eq(serviceProposals.reviewer, reviewer),
        gte(serviceProposals.reviewedAt, since),
        gt(serviceProposals.expiresAt, now),
      ),
    )
    .all();

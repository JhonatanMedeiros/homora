import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { runbookFieldsSchema } from '@homora/contracts';
import { agentIdentities, knowledgeRunbooks, monitors, syncDatabase } from '@homora/db';
import { defineProposalHandler } from '../../core/proposals-engine.js';
import { createRunbook, updateRunbook } from './runbook-writes.js';
import { boundMonitors, contentOf, currentRunbook } from './runbooks.js';

const id = z.number().int().safe().positive();
const text = runbookFieldsSchema.pick({ content: true, monitorIds: true }).shape;

export const runbookChangeSchema = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('create'), ...text }),
  z.strictObject({ op: z.literal('revise'), runbookId: id, baseVersion: id, ...text }),
]);
export type RunbookChange = z.output<typeof runbookChangeSchema>;

/** A proposal is worth only the authorization its author still has when a person approves it. */
function requireAuthorization(db: DatabaseSync, authorId: string, change: RunbookChange) {
  const row = syncDatabase(db)
    .select({ scopes: agentIdentities.scopes })
    .from(agentIdentities)
    .where(and(eq(agentIdentities.id, authorId), isNull(agentIdentities.revokedAt)))
    .get();
  const scopes = z.array(z.string()).parse(JSON.parse(row?.scopes ?? '[]'));
  const needed =
    change.op === 'revise' ? ['knowledge:propose', 'knowledge:read'] : ['knowledge:propose'];
  if (!needed.every((scope) => scopes.includes(scope))) throw new Error('Scope denied');
}

/** A new runbook or a new revision; only a person's approval runs this for real. */
export const runbookProposal = defineProposalHandler({
  kind: 'runbook',
  change: runbookChangeSchema,
  independent: () => true,
  bumpsVersion: false,
  apply(db, change, authorId) {
    // `pending` is the validation of a proposal being made, which is rolled back.
    if (authorId !== 'pending') requireAuthorization(db, authorId, change);
    const author = `agent:${authorId}`;
    const fields = { content: change.content, monitorIds: change.monitorIds };
    if (change.op === 'create') return createRunbook(db, { fields, author }).id;
    return updateRunbook(
      db,
      { id: change.runbookId, fields: { ...fields, version: change.baseVersion } },
      author,
    ).id;
  },
});

/** What a waiting proposal depends on: only the runbook it revises. */
export function runbookBaseState(db: DatabaseSync, change: RunbookChange) {
  if (change.op === 'create') return 'create';
  return (
    syncDatabase(db)
      .select({ version: knowledgeRunbooks.version })
      .from(knowledgeRunbooks)
      .where(eq(knowledgeRunbooks.id, change.runbookId))
      .get()?.version ?? null
  );
}

/** What the reviewer compares the proposal with: the text now and the monitors by name. */
export function runbookBefore(db: DatabaseSync, change: RunbookChange) {
  const current = change.op === 'revise' ? currentRunbook(db, change.runbookId) : null;
  const names =
    change.monitorIds.length > 0
      ? syncDatabase(db)
          .select({ id: monitors.id, name: monitors.name })
          .from(monitors)
          .where(inArray(monitors.id, change.monitorIds))
          .orderBy(asc(monitors.name))
          .all()
      : [];
  return {
    content: current ? contentOf(current.revision) : null,
    boundMonitors: current ? boundMonitors(db, current.book.id).map((monitor) => monitor.name) : [],
    proposedMonitors: names.map((monitor) => monitor.name),
  };
}

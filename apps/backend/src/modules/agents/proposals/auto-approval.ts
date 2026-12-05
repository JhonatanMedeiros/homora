import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  AUTO_APPROVAL_CATEGORIES,
  AUTO_APPROVAL_HOURLY_LIMIT,
  type AutoApprovalCategory,
} from '@homora/shared';
import { managedChangeSchema, type ManagedChange } from './managed-proposals.js';
import { isRevertible } from './proposal-revert.js';

type Proposal = { id: string; diff: unknown; state: string; batchId?: string | null };
const HOUR_MS = 60 * 60_000;

/** The category a change belongs to, or null when it must always wait for a person. */
function categoryOf({ kind, change }: ManagedChange, before: unknown): AutoApprovalCategory | null {
  if (!isRevertible({ kind, change } as ManagedChange)) return null;
  const op = (change as { op?: string }).op;
  if (kind === 'summary-layout' || (kind === 'group' && op === 'set-columns')) return 'layout';
  if (kind === 'acknowledgement')
    // Replacing an earlier acknowledgement has no exact inverse.
    return (before as { acknowledgement?: unknown } | null)?.acknowledgement === null
      ? 'acknowledgement'
      : null;
  if (kind === 'tag') {
    const previous = (before as { tags?: string[] } | null)?.tags ?? [];
    // Removing a tag is a deletion, and deletions always wait for a person.
    return previous.every((tag) => change.tags.includes(tag)) ? 'organization' : null;
  }
  // Removing a favorite is a deletion too.
  if (kind === 'pin') return op === 'pin' ? 'organization' : null;
  if (kind === 'page' || kind === 'group' || kind === 'card-order') return 'organization';
  return null;
}

function categoryOfProposal(proposal: Proposal) {
  const diff = proposal.diff as {
    kind?: string;
    change?: unknown;
    before?: unknown;
    revertOf?: unknown;
  };
  // A revert is itself reviewed: undoing a change should never happen without a person seeing it.
  if (diff?.kind !== 'managed' || diff.revertOf !== undefined) return null;
  const parsed = managedChangeSchema.safeParse(diff.change);
  return parsed.success ? categoryOf(parsed.data, diff.before) : null;
}

const approvedAs = <T extends Proposal>(proposal: T) => ({
  ...proposal,
  state: 'approved',
  autoApproved: true,
});

/** One inbox entry per applied proposal, named after the agent; its Undo reverts the proposal. */
function recordInbox(sqlite: DatabaseSync, agentId: string, proposals: Proposal[]) {
  const agent = z
    .object({ name: z.string() })
    .optional()
    .parse(sqlite.prepare('SELECT name FROM agent_identities WHERE id=?').get(agentId));
  const now = Date.now();
  for (const proposal of proposals)
    sqlite
      .prepare(
        `INSERT INTO inbox_notifications(kind,service_name,confirmed_at,started_at,reason,proposal_id)
           VALUES('auto-approved',?,?,?,?,?)`,
      )
      .run(
        agent?.name ?? '',
        now,
        now,
        (proposal.diff as { change?: { kind?: string } }).change?.kind ?? null,
        proposal.id,
      );
}

/** Replaces an agent's policy, audited with the person who changed it. */
function writePolicy(
  sqlite: DatabaseSync,
  agentId: string,
  categories: AutoApprovalCategory[],
  human: string,
) {
  if (!sqlite.prepare('SELECT 1 FROM agent_identities WHERE id=?').get(agentId))
    throw new Error('agent-not-found');
  sqlite.prepare('DELETE FROM agent_auto_approvals WHERE agent_id=?').run(agentId);
  const now = Date.now();
  const chosen = AUTO_APPROVAL_CATEGORIES.filter((category) => categories.includes(category));
  for (const category of chosen)
    sqlite
      .prepare(
        'INSERT INTO agent_auto_approvals(agent_id,category,enabled_by,created_at) VALUES(?,?,?,?)',
      )
      .run(agentId, category, human, now);
  sqlite
    .prepare('INSERT INTO audit_events(actor,action,result,created_at,detail) VALUES(?,?,?,?,?)')
    .run(human, 'agent-auto-approval-update', 'ok', now, `${agentId}:${chosen.join(',') || 'off'}`);
  return chosen;
}

function policyOf(sqlite: DatabaseSync, agentId: string): AutoApprovalCategory[] {
  return z
    .array(z.object({ category: z.enum(AUTO_APPROVAL_CATEGORIES) }))
    .parse(
      sqlite
        .prepare('SELECT category FROM agent_auto_approvals WHERE agent_id=? ORDER BY category')
        .all(agentId),
    )
    .map((row) => row.category);
}

/** Every proposal is in an enabled category, still pending, and the hourly limit has room. */
function isEligible(sqlite: DatabaseSync, agentId: string, proposals: Proposal[]) {
  const allowed = policyOf(sqlite, agentId);
  if (allowed.length === 0 || proposals.length === 0) return false;
  const qualifies = proposals.every((proposal) => {
    const category = categoryOfProposal(proposal);
    return proposal.state === 'pending' && category !== null && allowed.includes(category);
  });
  if (!qualifies) return false;
  const recent = z
    .object({ n: z.number() })
    .parse(
      sqlite
        .prepare('SELECT COUNT(*) AS n FROM service_proposals WHERE reviewer=? AND reviewed_at>?')
        .get(`policy:${agentId}`, Date.now() - HOUR_MS),
    );
  return recent.n + proposals.length <= AUTO_APPROVAL_HOURLY_LIMIT;
}

/**
 * The per-agent policy a person sets, and its enforcement after a proposal is stored. Approval
 * goes through the ordinary review with the reviewer `policy:<agent>`, and leaves an inbox entry
 * whose Undo reverts it.
 */
export function createAutoApprovals(context: {
  sqlite: DatabaseSync;
  transaction: <T>(work: () => T) => T;
  decide: (id: string, accept: boolean, human: string) => unknown;
  decideBatch: (batchId: string, accept: boolean, human: string) => unknown;
}) {
  const { sqlite, transaction, decide, decideBatch } = context;
  const policy = (agentId: string) => policyOf(sqlite, agentId);
  const setPolicy = (agentId: string, categories: AutoApprovalCategory[], human: string) =>
    transaction(() => writePolicy(sqlite, agentId, categories, human));
  const eligible = (agentId: string, proposals: Proposal[]) =>
    isEligible(sqlite, agentId, proposals);
  /** Applies the policy to one stored proposal; anything that fails leaves it waiting. */
  function afterProposal<T extends Proposal>(agentId: string, proposal: T) {
    if (!eligible(agentId, [proposal])) return proposal;
    try {
      decide(proposal.id, true, `policy:${agentId}`);
    } catch {
      // Stale or changed meanwhile: it stays pending for a person, as without a policy.
      return proposal;
    }
    recordInbox(sqlite, agentId, [proposal]);
    return approvedAs(proposal);
  }
  function afterBatch<T extends { batchId: string; proposals: Proposal[] }>(
    agentId: string,
    batch: T,
  ) {
    if (!eligible(agentId, batch.proposals)) return batch;
    try {
      decideBatch(batch.batchId, true, `policy:${agentId}`);
    } catch {
      // Stale or changed meanwhile: it stays pending for a person, as without a policy.
      return batch;
    }
    recordInbox(sqlite, agentId, batch.proposals);
    return { ...batch, proposals: batch.proposals.map((proposal) => approvedAs(proposal)) };
  }
  return { policy, setPolicy, afterProposal, afterBatch };
}

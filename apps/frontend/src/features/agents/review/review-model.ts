import type { Risk } from '../proposal-cards/index';
import { highestRisk, proposalRisk } from '../proposal-cards/index';
import type { Proposal } from '../identities/index';

/** One thing to decide: a single proposal, or a batch decided together. */
export type ReviewEntry = {
  key: string;
  batchId?: string;
  proposals: Proposal[];
  risk: Risk;
};

/** Groups the waiting proposals into entries, keeping the order of their first appearance. */
export function reviewEntries(pending: Proposal[]): ReviewEntry[] {
  const entries: ReviewEntry[] = [];
  const batches = new Map<string, ReviewEntry>();
  for (const proposal of pending) {
    const risk = proposalRisk(proposal);
    if (!proposal.batchId) {
      entries.push({ key: proposal.id, proposals: [proposal], risk });
      continue;
    }
    const batch = batches.get(proposal.batchId);
    if (batch) {
      batch.proposals.push(proposal);
      batch.risk = highestRisk([batch.risk, risk]);
    } else {
      const entry = {
        key: `batch:${proposal.batchId}`,
        batchId: proposal.batchId,
        proposals: [proposal],
        risk,
      };
      batches.set(proposal.batchId, entry);
      entries.push(entry);
    }
  }
  return entries;
}

export type Filter = 'all' | 'low' | 'attention';

export const matches = (entry: ReviewEntry, filter: Filter) =>
  filter === 'all' || (filter === 'low' ? entry.risk === 'low' : entry.risk !== 'low');

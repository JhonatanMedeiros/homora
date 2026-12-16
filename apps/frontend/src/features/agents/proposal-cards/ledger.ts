import { parseDiff, type Proposal } from '../identities/index';

const revertOf = (proposal: Proposal) =>
  proposal.state === 'approved' ? parseDiff(proposal.diff)?.revertOf : undefined;

/** Approved changes whose undo is still in effect: an undo that was itself undone does not count. */
export function revertedIds(proposals: readonly Proposal[]): Set<string> {
  const undone = new Set(proposals.map((proposal) => revertOf(proposal)));
  return new Set(
    proposals.flatMap((proposal) => {
      const target = revertOf(proposal);
      return target && !undone.has(proposal.id) ? [target] : [];
    }),
  );
}

/** When it was decided; older answers only say when it was made. */
export const decidedAt = (proposal: Proposal) => proposal.reviewedAt ?? proposal.createdAt ?? 0;

/** Latest decision first. */
export const byDecision = (a: Proposal, b: Proposal) =>
  decidedAt(b) - decidedAt(a) || a.id.localeCompare(b.id);

/** Only a reviewed change of Homora's own settings has a computed inverse. */
export const mayUndo = (proposal: Proposal) =>
  proposal.state === 'approved' && parseDiff(proposal.diff)?.kind === 'managed';

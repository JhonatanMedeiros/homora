import type { RefObject } from 'react';
import { toast } from 'sonner';
import type { Service } from '@homora/shared';
import { t } from '@/i18n';
import { parseDiff, type Proposal } from './agent-model';
import { BatchItem } from './batch-item';
import { revertedIds } from './ledger';
import { ProposalCard } from './proposal-card';
import { ProposalRow } from './proposal-row';
import type { useAgentWorkspace } from './use-agent-workspace';

type Workspace = ReturnType<typeof useAgentWorkspace>;

/** Reviewing proposals and drawing each one as a card, a batch item or a history row. */
export function useProposalViews({
  workspace,
  services,
  sectionRef,
  onSetupConnection,
  onApplied,
}: {
  workspace: Workspace;
  services: Service[];
  sectionRef: RefObject<HTMLElement | null>;
  onSetupConnection: (draft: unknown) => void;
  onApplied: () => void | Promise<void>;
}) {
  const {
    agents,
    proposals,
    load,
    now,
    recreating,
    reviewing,
    review: reviewProposal,
    recreate,
    refresh,
    expired,
  } = workspace;
  /** The reviewed card leaves the list, so keyboard focus would fall back to the page start. */
  const review = async (id: string, approve: boolean, batch = false, quiet = false) => {
    const done = await reviewProposal(id, approve, batch, quiet);
    sectionRef.current?.querySelector<HTMLElement>('[role="tabpanel"]')?.focus();
    return done;
  };
  /** Routine proposals, approved in order; the first one that fails leaves the rest waiting. */
  const approveMany = async (ids: string[]) => {
    let approved = 0;
    for (const id of ids) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- approved in order, stopping at the first failure
      if (!(await review(id, true, false, true))) break;
      approved += 1;
    }
    if (approved > 0) toast.success(t('proposal.approvedMany', { count: approved }));
  };
  const serviceFor = (proposal: Proposal) =>
    services.find((service) => service.id === parseDiff(proposal.diff)?.id);
  const agentName = (id: string) =>
    agents?.find((agent) => agent.id === id)?.name ?? t('agents.fallbackName');

  const renderBatchItem = (proposal: Proposal, open: boolean) => {
    const diff = parseDiff(proposal.diff);
    return (
      <BatchItem
        key={proposal.id}
        proposal={proposal}
        agentName={agentName(proposal.author)}
        current={services.find((service) => service.id === diff?.id)}
        defaultOpen={open}
      />
    );
  };

  const renderProposal = (proposal: Proposal) => {
    const diff = parseDiff(proposal.diff);
    return (
      <ProposalCard
        key={proposal.id}
        proposal={proposal}
        now={now}
        onRefresh={
          proposal.state === 'stale' && !proposal.batchId
            ? () => void refresh(proposal.id)
            : undefined
        }
        onRecreate={
          proposal.state === 'expired' &&
          !recreating &&
          (!proposal.batchId ||
            expired.find((p) => p.batchId === proposal.batchId)?.id === proposal.id)
            ? () => void recreate(proposal.id)
            : undefined
        }
        agentName={agentName(proposal.author)}
        current={services.find((service) => service.id === diff?.id)}
        busy={reviewing !== null}
        onReview={(approve) => void review(proposal.id, approve)}
        onSetupConnection={onSetupConnection}
      />
    );
  };

  const reverted = revertedIds(proposals ?? []);
  /** An undo changes the configuration, as an approval does. */
  const onReverted = () => void load().then(onApplied);

  const renderRow = (proposal: Proposal) => {
    const diff = parseDiff(proposal.diff);
    return (
      <ProposalRow
        key={proposal.id}
        proposal={proposal}
        agentName={agentName(proposal.author)}
        current={services.find((service) => service.id === diff?.id)}
        reverted={reverted.has(proposal.id)}
        onReverted={onReverted}
        onRecreate={
          proposal.state === 'expired' &&
          !recreating &&
          (!proposal.batchId ||
            expired.find((p) => p.batchId === proposal.batchId)?.id === proposal.id)
            ? () => void recreate(proposal.id)
            : undefined
        }
      />
    );
  };

  return { review, approveMany, serviceFor, agentName, renderProposal, renderBatchItem, renderRow };
}

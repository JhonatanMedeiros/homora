import { useState } from 'react';
import type { Service } from '@homora/shared';
import { Collapsible, CollapsibleContent } from '@homora/ui/collapsible';
import { parseDiff, proposalSummary, type Proposal } from './identities/index';
import { ChangedFields, ChangesToggle, ProposalBody } from './proposal-cards/index';
import { diffRisk } from './proposal-cards/index';
import { RiskLabel } from './proposal-cards/index';

/** One change of a batch: its own summary and changes, decided together with the rest. */
export function BatchItem({
  proposal,
  agentName,
  current,
  defaultOpen = true,
}: {
  proposal: Proposal;
  agentName: string;
  current?: Service;
  defaultOpen?: boolean;
}) {
  const diff = parseDiff(proposal.diff);
  const summary = proposalSummary(diff, current);
  const [open, setOpen] = useState(
    defaultOpen || diff?.kind === 'agent' || diff?.kind === 'managed',
  );
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <RiskLabel risk={diffRisk(diff)} />
            <p className="font-label font-medium">{summary}</p>
            <p className="text-sm text-muted-foreground">{agentName}</p>
            <ChangedFields proposal={proposal} current={current} />
          </div>
          <ChangesToggle name={summary} open={open} />
        </div>
        <CollapsibleContent>
          <ProposalBody proposal={proposal} current={current} />
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

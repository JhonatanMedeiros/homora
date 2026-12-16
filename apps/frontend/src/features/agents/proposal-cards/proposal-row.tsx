import type { Service } from '@homora/shared';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { t } from '@/i18n/index';
import { formatDate, parseDiff, proposalSummary, STATES, type Proposal } from '../identities/index';
import { ManagedProposalChange } from '../managed-proposal-change';
import { ProposalChange } from './proposal-change';
import { decidedAt, mayUndo } from './ledger';
import { LedgerUndo } from './ledger-undo';

type Props = {
  proposal: Proposal;
  agentName: string;
  current?: Service;
  onRecreate?: () => void;
  /** An undo of this change is in effect. */
  reverted?: boolean;
  onReverted?: () => void;
};

/**
 * Compact proposal for finished states (expired, approved, rejected): details open on demand. An
 * applied change is a ledger entry, with its undo.
 */
export function ProposalRow({
  proposal,
  agentName,
  current,
  onRecreate,
  reverted,
  onReverted,
}: Props) {
  const diff = parseDiff(proposal.diff);
  const summary = proposalSummary(diff, current);
  const name = diff?.revertOf ? t('ledger.undoOf', { name: summary }) : summary;
  return (
    <li className="rounded-lg border bg-card">
      <Collapsible>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
          <CollapsibleTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="group min-w-0 flex-1 basis-full justify-start gap-2 px-1 text-left sm:basis-0"
              aria-label={t('proposal.toggleDetails', { name })}
            >
              <ChevronDown
                data-icon="inline-start"
                className="transition-transform group-data-[state=open]:rotate-180"
              />
              <span className="truncate font-medium">{name}</span>
            </Button>
          </CollapsibleTrigger>
          <span className="text-xs text-muted-foreground">
            {agentName} · {formatDate(decidedAt(proposal) || proposal.expiresAt)}
          </span>
          <Badge variant={proposal.state === 'approved' ? 'success' : 'secondary'}>
            {STATES[proposal.state] ? t(STATES[proposal.state]) : proposal.state}
          </Badge>
          {proposal.autoApproved && <Badge variant="outline">{t('ledger.automatic')}</Badge>}
          {reverted && <Badge variant="outline">{t('ledger.reverted')}</Badge>}
          {onReverted && !reverted && mayUndo(proposal) && (
            <LedgerUndo id={proposal.id} name={name} onUndone={onReverted} />
          )}
          {onRecreate && (
            <Button type="button" variant="outline" size="sm" onClick={onRecreate}>
              {t(proposal.batchId ? 'proposal.recreateBatch' : 'proposal.recreate')}
            </Button>
          )}
        </div>
        <CollapsibleContent className="border-t px-4 py-3">
          {diff?.kind === 'managed' && diff.change ? (
            <ManagedProposalChange diff={diff} />
          ) : diff && diff.kind !== 'agent' ? (
            <ProposalChange diff={diff} current={current} />
          ) : (
            <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm">
              {diff ? JSON.stringify(diff, null, 2) : proposal.diff}
            </pre>
          )}
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

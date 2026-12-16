import type { Service } from '@homora/shared';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { CollapsibleTrigger } from '@homora/ui/collapsible';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n/index';
import { parseDiff, STATES, type Proposal } from '../identities/index';
import { ManagedProposalChange } from '../managed-proposal-change';
import { changedFieldLabels } from './proposal-diff';
import { ProposalChange } from './proposal-change';

/** What the proposal changes, in full: the body of a proposal card or of one item of a batch. */
export function ProposalBody({ proposal, current }: { proposal: Proposal; current?: Service }) {
  const diff = parseDiff(proposal.diff);
  return diff?.kind === 'agent' ? (
    <div className="flex flex-col gap-2">
      <p>{t('proposal.agentReview')}</p>
      <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm">
        {JSON.stringify(diff, null, 2)}
      </pre>
    </div>
  ) : diff?.kind === 'managed' && diff.change ? (
    <ManagedProposalChange diff={diff} />
  ) : diff ? (
    <ProposalChange diff={diff} current={current} hideTitle />
  ) : (
    <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm">{proposal.diff}</pre>
  );
}

/** The fields a proposal touches, as small tags under its title. */
export function ChangedFields({ proposal, current }: { proposal: Proposal; current?: Service }) {
  const diff = parseDiff(proposal.diff);
  const labels = diff ? changedFieldLabels(diff, current) : [];
  if (labels.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {labels.map((label) => (
        <li key={label}>
          <Badge variant="secondary">{label}</Badge>
        </li>
      ))}
    </ul>
  );
}

/** Opens and closes the changes of a proposal. */
export function ChangesToggle({ name, open }: { name: string; open: boolean }) {
  return (
    <CollapsibleTrigger asChild>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={`${open ? t('proposal.hideChanges') : t('proposal.showChanges')}: ${name}`}
      >
        {open ? t('proposal.hideChanges') : t('proposal.showChanges')}
        <ChevronDown
          data-icon="inline-end"
          className={cn('transition-transform', open && 'rotate-180')}
        />
      </Button>
    </CollapsibleTrigger>
  );
}

const badgeVariant = {
  pending: 'default',
  approved: 'success',
  rejected: 'destructive',
  expired: 'secondary',
  withdrawn: 'secondary',
  stale: 'secondary',
} as const;

/** How a decided or lapsed proposal ended. */
export function ProposalStateBadge({ state }: { state: Proposal['state'] }) {
  return (
    <Badge variant={badgeVariant[state as keyof typeof badgeVariant] ?? 'secondary'}>
      {STATES[state] ? t(STATES[state]) : state}
    </Badge>
  );
}

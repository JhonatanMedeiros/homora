import type { Service } from '@homora/shared';
import { Check, RefreshCw, X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Kbd } from '@homora/ui/kbd';
import { formatDate, parseDiff, proposalSummary, type Proposal } from '../identities/index';
import { ApproveButton } from './approve-button';
import { diffRisk, needsHold } from './proposal-risk';
import { confirmCopy, DETAIL_FOOTER_CLASS, validity } from './proposal-decision';
import { ProposalBody, ProposalStateBadge } from './proposal-card-parts';
import { RiskLabel } from './risk-label';
import { t } from '@/i18n/index';

type Props = {
  proposal: Proposal;
  agentName: string;
  current?: Service;
  onReview: (approve: boolean) => void;
  onSetupConnection: (draft: unknown) => void;
  hideReview?: boolean;
  /** A decision is in flight (this card's or another's): nothing can be decided until it ends. */
  busy?: boolean;
  now?: number;
  onRecreate?: () => void;
  /** Re-bases a stale proposal on the current configuration, keeping what was asked. */
  onRefresh?: () => void;
};

/**
 * An agent proposal in full: its risk, what it changes, who suggested it, how long it is valid,
 * and the decision. The changes are always shown, so nothing is approved without being seen.
 */
export function ProposalCard({
  proposal,
  agentName,
  current,
  onReview,
  onSetupConnection,
  hideReview,
  busy,
  now,
  onRecreate,
  onRefresh,
}: Props) {
  const diff = parseDiff(proposal.diff);
  const pending = proposal.state === 'pending';
  const summary = proposalSummary(diff, current);
  const risk = diffRisk(diff);
  const hold = needsHold(risk);
  return (
    <article aria-label={summary} className="flex min-w-0 flex-col">
      <header className="flex flex-col gap-1.5 border-b px-4 py-4 lg:px-6">
        <div className="flex items-center justify-between gap-2">
          <RiskLabel risk={risk} />
          {!pending && <ProposalStateBadge state={proposal.state} />}
        </div>
        <h3 className="font-label text-xl font-semibold">{summary}</h3>
        <p className="text-sm text-muted-foreground">
          {agentName} · {validity(proposal, now, pending)}
          {pending && proposal.refreshedAt
            ? ` · ${t('proposal.refreshed', { date: formatDate(proposal.refreshedAt) })}`
            : ''}
        </p>
        {proposal.batchId && (
          <p className="text-sm text-muted-foreground">
            {t('proposal.batch', { id: proposal.batchId })}
          </p>
        )}
      </header>
      <div className="flex min-w-0 flex-col gap-4 px-4 py-4 lg:px-6">
        <ProposalBody proposal={proposal} current={current} />
      </div>
      {!hideReview && (pending || proposal.state === 'stale') && (
        <footer className={DETAIL_FOOTER_CLASS}>
          {pending ? (
            hold && (
              <p className="mr-auto text-xs text-muted-foreground max-sm:basis-full">
                {t('proposal.holdHint')}
              </p>
            )
          ) : (
            <p className="mr-auto text-sm text-muted-foreground max-sm:basis-full">
              {proposal.staleReason
                ? t(`proposal.stale.${proposal.staleReason}`)
                : t('proposal.staleHint')}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="max-sm:flex-1"
            disabled={busy}
            onClick={() => onReview(false)}
          >
            <X data-icon="inline-start" />
            {t(proposal.staleReason === 'target-gone' ? 'proposal.retire' : 'proposal.reject')}
            <Kbd aria-hidden="true" className="max-lg:hidden">
              R
            </Kbd>
          </Button>
          {!pending && onRefresh && proposal.staleReason === 'config-changed' && (
            <ApproveButton
              confirm={risk === 'destructive'}
              title={t('proposal.refreshConfirmTitle')}
              actionLabel={t('proposal.refresh')}
              variant="outline"
              description={t('proposal.refreshConfirmBody', { name: summary })}
              disabled={busy}
              onApprove={onRefresh}
            >
              <RefreshCw data-icon="inline-start" />
              {t('proposal.refresh')}
            </ApproveButton>
          )}
          {/* Always present: the buttons keep their places when a proposal turns stale. */}
          <ApproveButton
            confirm={hold}
            {...confirmCopy(risk, summary)}
            variant={risk === 'destructive' ? 'destructive' : 'default'}
            disabled={busy || !pending}
            shortcut="a"
            onApprove={() => onReview(true)}
          >
            <Check data-icon="inline-start" />
            {hold
              ? t('proposal.holdApprove')
              : t(
                  diff?.change?.kind === 'connection-setup'
                    ? 'proposal.managed.approveSetup'
                    : 'proposal.approve',
                )}
          </ApproveButton>
        </footer>
      )}
      {proposal.state === 'expired' && (
        <footer className="flex items-center justify-between gap-2 border-t px-4 py-3 lg:px-6">
          <p>{t('proposal.expiredHint')}</p>
          {onRecreate && (
            <Button type="button" variant="outline" onClick={onRecreate}>
              {t(proposal.batchId ? 'proposal.recreateBatch' : 'proposal.recreate')}
            </Button>
          )}
        </footer>
      )}
      {proposal.state === 'approved' && diff?.change?.kind === 'connection-setup' && (
        <footer className="border-t px-4 py-3 lg:px-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => onSetupConnection(diff.change?.change)}
          >
            {t('proposal.managed.openSetup')}
          </Button>
        </footer>
      )}
    </article>
  );
}

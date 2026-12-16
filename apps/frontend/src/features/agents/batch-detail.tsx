import { type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Kbd } from '@homora/ui/kbd';
import { t } from '@/i18n';
import { type Proposal } from './identities/index';
import { ApproveButton } from './approve-button';
import { confirmCopy, DETAIL_FOOTER_CLASS, validity, type ReviewEntry } from './review/index';
import { needsHold } from './proposal-cards/index';
import { RiskLabel } from './proposal-cards/index';

type BatchDetailProps = {
  entry: ReviewEntry;
  busy: boolean;
  now?: number;
  agentName: (id: string) => string;
  onReview: (approve: boolean) => void;
  renderBatchItem: (proposal: Proposal, open: boolean) => ReactNode;
};

/** Rejects or approves the whole batch; risky ones ask again before approving. */
function BatchFooter({
  entry,
  busy,
  title,
  onReview,
}: Pick<BatchDetailProps, 'entry' | 'busy' | 'onReview'> & { title: string }) {
  const hold = needsHold(entry.risk);
  const copy =
    entry.risk === 'destructive'
      ? { title: t('proposal.confirmTitle'), description: t('proposal.confirmBatchBody') }
      : confirmCopy(entry.risk, title);
  return (
    <footer className={DETAIL_FOOTER_CLASS}>
      {hold && (
        <p className="mr-auto text-xs text-muted-foreground max-sm:basis-full">
          {t('proposal.holdHint')}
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
        {t('proposal.batchReject')}
        <Kbd aria-hidden="true" className="max-lg:hidden">
          R
        </Kbd>
      </Button>
      <ApproveButton
        confirm={hold}
        {...copy}
        variant={entry.risk === 'destructive' ? 'destructive' : 'default'}
        disabled={busy || !entry.proposals.every((item) => item.state === 'pending')}
        shortcut="a"
        onApprove={() => onReview(true)}
      >
        <Check data-icon="inline-start" />
        {hold
          ? t('proposal.holdApprove')
          : `${t('proposal.batchApprove')} (${entry.proposals.length})`}
      </ApproveButton>
    </footer>
  );
}

/** A batch in full: every change it holds, decided together. */
export function BatchDetail({
  entry,
  busy,
  now,
  agentName,
  onReview,
  renderBatchItem,
}: BatchDetailProps) {
  const first = entry.proposals[0];
  const title = t('proposal.batchTitle', { count: entry.proposals.length });
  // With a short batch every change is on screen, so nothing is approved without being seen.
  const open = entry.proposals.length <= 3;
  return (
    <article aria-label={title} className="flex min-w-0 flex-col">
      <header className="flex flex-col gap-1.5 border-b px-4 py-4 lg:px-6">
        <RiskLabel risk={entry.risk} />
        <h3 className="font-label text-xl font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">
          {agentName(first.author)} · {validity(first, now, true)}
        </p>
        <p className="text-sm text-muted-foreground">{t('proposal.batchHint')}</p>
      </header>
      <ul className="flex flex-col divide-y px-4 py-4 lg:px-6">
        {entry.proposals.map((item) => renderBatchItem(item, open))}
      </ul>
      <BatchFooter entry={entry} busy={busy} title={title} onReview={onReview} />
    </article>
  );
}

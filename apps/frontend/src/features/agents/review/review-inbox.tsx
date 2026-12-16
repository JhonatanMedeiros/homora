import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@homora/ui/sheet';
import { t } from '@/i18n/index';
import type { Proposal, Service } from '../identities/index';
import { BatchDetail } from '../batch-detail';
import { ReviewQueue } from './review-queue';
import { matches, reviewEntries, type Filter, type ReviewEntry } from './review-model';
import { shortcutAllowed } from '../review-shortcuts';
import { ReviewShortcutHint } from './review-shortcut-hint';

type Props = {
  pending: Proposal[];
  /** The id being decided, if any: every decision waits for it. */
  reviewing?: string | null;
  now?: number;
  agentName: (id: string) => string;
  serviceFor: (proposal: Proposal) => Service | undefined;
  onReview: (id: string, approve: boolean, batch?: boolean) => void;
  /** Approves routine proposals one after the other. */
  onApproveMany: (ids: string[]) => void;
  renderProposal: (proposal: Proposal) => ReactNode;
  renderBatchItem: (proposal: Proposal, open: boolean) => ReactNode;
};

/**
 * The review queue: every waiting proposal on one side and the selected one in full on the other.
 * On a phone the queue moves into a sheet and the proposals are paged one at a time.
 */
export function ReviewInbox({
  pending,
  reviewing,
  now,
  agentName,
  serviceFor,
  onReview,
  onApproveMany,
  renderProposal,
  renderBatchItem,
}: Props) {
  const all = reviewEntries(pending);
  const counts = {
    all: all.length,
    low: all.filter((entry) => entry.risk === 'low').length,
    attention: all.filter((entry) => entry.risk !== 'low').length,
  };
  const [chosen, setFilter] = useState<Filter>('all');
  // A filter that runs out of entries falls back to everything instead of an empty queue.
  const filter = chosen !== 'all' && counts[chosen] === 0 ? 'all' : chosen;
  const entries = all.filter((entry) => matches(entry, filter));

  // The selection remembers its place, so deciding the selected entry moves on to its neighbour.
  const [chosenEntry, setChosenEntry] = useState({ key: entries[0]?.key, index: 0 });
  const found = entries.findIndex((entry) => entry.key === chosenEntry.key);
  const index = found >= 0 ? found : Math.min(chosenEntry.index, entries.length - 1);
  const selected = entries[index];
  if (selected && (selected.key !== chosenEntry.key || index !== chosenEntry.index))
    setChosenEntry({ key: selected.key, index });

  const [queueOpen, setQueueOpen] = useState(false);
  const select = (entry: ReviewEntry | undefined) =>
    entry && setChosenEntry({ key: entry.key, index: entries.indexOf(entry) });

  const busy = Boolean(reviewing);
  const reject = (entry: ReviewEntry) =>
    onReview(entry.batchId ?? entry.proposals[0].id, false, Boolean(entry.batchId));
  // Always read the latest selection from the key handler without re-subscribing on each render.
  const latest = useRef({ entries, index, busy, reject });
  useEffect(() => {
    latest.current = { entries, index, busy, reject };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!shortcutAllowed(event) || event.repeat) return;
      const { entries: list, index: at, busy: waiting, reject: decline } = latest.current;
      const key = event.key.toLowerCase();
      if (key === 'j' || key === 'k') {
        const next = list[at + (key === 'j' ? 1 : -1)];
        if (next) setChosenEntry({ key: next.key, index: at + (key === 'j' ? 1 : -1) });
      } else if (key === 'r' && list[at] && !waiting) decline(list[at]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [latest]);

  const routine = all
    .filter(
      (entry) => entry.risk === 'low' && !entry.batchId && entry.proposals[0].state === 'pending',
    )
    .map((entry) => entry.proposals[0].id);

  const queue = (onPick?: () => void) => (
    <ReviewQueue
      filter={filter}
      counts={counts}
      entries={entries}
      selectedKey={selected?.key}
      routine={routine}
      busy={busy}
      now={now}
      agentName={agentName}
      serviceFor={serviceFor}
      onFilter={setFilter}
      onSelect={select}
      onApproveMany={onApproveMany}
      onPick={onPick}
    />
  );

  const detail = selected ? (
    selected.batchId ? (
      <BatchDetail
        key={selected.key}
        entry={selected}
        busy={busy}
        now={now}
        agentName={agentName}
        onReview={(approve) => onReview(selected.batchId!, approve, true)}
        renderBatchItem={renderBatchItem}
      />
    ) : (
      renderProposal(selected.proposals[0])
    )
  ) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid min-w-0 rounded-xl border bg-card lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="hidden min-h-0 flex-col rounded-l-xl border-r lg:flex">{queue()}</div>
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-2 border-b px-2 py-2 lg:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('proposal.previous')}
              disabled={index <= 0}
              onClick={() => select(entries[index - 1])}
            >
              <ChevronLeft />
            </Button>
            <p className="flex-1 text-center text-sm text-muted-foreground" aria-live="polite">
              {t('proposal.position', { current: index + 1, total: entries.length })}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('proposal.next')}
              disabled={index >= entries.length - 1}
              onClick={() => select(entries[index + 1])}
            >
              <ChevronRight />
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setQueueOpen(true)}>
              {t('proposal.queue')}
            </Button>
          </div>
          {detail}
        </div>
      </div>
      <ReviewShortcutHint />
      <Sheet open={queueOpen} onOpenChange={setQueueOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-xl">
          <SheetHeader>
            <SheetTitle>{t('proposal.queue')}</SheetTitle>
            <SheetDescription>{t('proposal.queueLabel')}</SheetDescription>
          </SheetHeader>
          {queueOpen && queue(() => setQueueOpen(false))}
        </SheetContent>
      </Sheet>
    </div>
  );
}

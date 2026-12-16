import { ListChecks } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@homora/ui/alert-dialog';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { t } from '@/i18n/index';
import { parseDiff, proposalSummary, type Proposal, type Service } from '../identities/index';
import { type Filter, type ReviewEntry } from './review-model';
import { RiskLabel, validity } from '../proposal-cards/index';

/** The waiting proposals as a list: filtered by risk, with a button for the routine ones. */
export function ReviewQueue({
  filter,
  counts,
  entries,
  selectedKey,
  routine,
  busy,
  now,
  agentName,
  serviceFor,
  onFilter,
  onSelect,
  onApproveMany,
  onPick,
}: {
  filter: Filter;
  counts: Record<Filter, number>;
  entries: ReviewEntry[];
  selectedKey: string | undefined;
  /** The ids of the routine proposals that can be approved together. */
  routine: string[];
  busy: boolean;
  now?: number;
  agentName: (id: string) => string;
  serviceFor: (proposal: Proposal) => Service | undefined;
  onFilter: (filter: Filter) => void;
  onSelect: (entry: ReviewEntry) => void;
  onApproveMany: (ids: string[]) => void;
  /** Runs after an entry is chosen, for the sheet that closes itself. */
  onPick?: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 border-b p-3">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          spacing={1}
          value={filter}
          aria-label={t('proposal.filterLabel')}
          className="flex-wrap"
          onValueChange={(value) => value && onFilter(value as Filter)}
        >
          {(['all', 'low', 'attention'] as const).map((id) => (
            <ToggleGroupItem key={id} value={id} className="rounded-full px-3 text-xs">
              {t(`proposal.filter.${id}`, { count: counts[id] })}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {routine.length > 1 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="outline" size="sm" disabled={busy} className="w-full">
                <ListChecks data-icon="inline-start" />
                {t('proposal.approveLow', { count: routine.length })}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t('proposal.approveLowTitle', { count: routine.length })}
                </AlertDialogTitle>
                <AlertDialogDescription>{t('proposal.approveLowBody')}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                <AlertDialogAction onClick={() => onApproveMany(routine)}>
                  {t('proposal.approveLow', { count: routine.length })}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      <ul
        aria-label={t('proposal.queueLabel')}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto"
      >
        {entries.map((entry) => {
          const first = entry.proposals[0];
          const title = entry.batchId
            ? t('proposal.batchTitle', { count: entry.proposals.length })
            : proposalSummary(parseDiff(first.diff), serviceFor(first));
          const current = entry.key === selectedKey;
          return (
            <li key={entry.key} className="border-b last:border-b-0">
              <Button
                variant="ghost"
                type="button"
                aria-current={current || undefined}
                onClick={() => {
                  onSelect(entry);
                  onPick?.();
                }}
                className={cn(
                  'h-auto p-0 whitespace-normal font-normal',
                  'flex w-full flex-col gap-1 border-l-2 border-transparent px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
                  current && 'border-primary bg-primary/10 hover:bg-primary/10',
                )}
              >
                <span className="font-label text-sm font-medium">{title}</span>
                <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <RiskLabel risk={entry.risk} />
                  <span className="font-mono tabular-nums">{validity(first, now, true)}</span>
                </span>
                <span className="text-xs text-muted-foreground">{agentName(first.author)}</span>
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

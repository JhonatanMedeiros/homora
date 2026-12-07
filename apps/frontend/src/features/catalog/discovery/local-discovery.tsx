import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { ImportPreview } from '@/features/catalog/transfer/import-preview';
import {
  LocalDiscoveryNone,
  LocalDiscoveryOff,
  LocalDiscoveryScanBar,
  RescanButton,
} from './local-discovery-parts';
import { SuggestionList } from './suggestion-list';
import { DiscoveryReviewDialog } from './review-dialog';
import { SkippedContainers } from './skipped-containers';
import { useLocalDiscovery } from './use-local-discovery';

/**
 * Card suggestions from the labels of this host's Docker containers. Nothing is added without
 * review: the user selects containers and confirms, and the server re-queries Docker.
 */
export function LocalDiscovery({ onImported }: { onImported: () => void | Promise<void> }) {
  const { state, selected, setSelected, busy, rescan, review, startReview, items, newCount } =
    useLocalDiscovery(onImported);

  return (
    <div className="flex flex-col gap-4">
      {state.status === 'loading' && <SectionSkeleton label={t('discovery.loading')} />}
      {state.status === 'disabled' && <LocalDiscoveryOff />}
      {state.status === 'error' && (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      {state.status === 'ready' && (
        <>
          <LocalDiscoveryScanBar
            scanned={state.found.scanned}
            newCount={newCount}
            busy={busy}
            onRescan={rescan}
          />
          {items.length === 0 ? (
            <LocalDiscoveryNone />
          ) : (
            <SuggestionList
              idPrefix="discovery"
              label={t('discovery.list')}
              items={items}
              selected={selected}
              onChange={setSelected}
              disabled={busy}
            />
          )}
          {state.found.plan.issues.length > 0 && (
            <ImportPreview plan={{ ...state.found.plan, services: [] }} />
          )}
          <SkippedContainers
            skipped={state.found.skipped ?? []}
            total={state.found.skippedTotal ?? 0}
          />
          {newCount > 0 && (
            <div>
              <Button type="button" disabled={busy || selected.size === 0} onClick={startReview}>
                {selected.size > 0
                  ? `${t('discovery.review')} (${selected.size})`
                  : t('discovery.review')}
              </Button>
            </div>
          )}
        </>
      )}
      {state.status === 'error' && (
        <div>
          <RescanButton busy={busy} onRescan={rescan} />
        </div>
      )}
      <DiscoveryReviewDialog review={review} />
    </div>
  );
}

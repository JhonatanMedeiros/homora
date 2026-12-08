import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { FormError } from '@/components/form-error';
import { ActivitySkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { ActivityFeed } from './activity-feed';
import type { ActivityEvent } from './activity-model';

/** The feed with its loading, failure, empty and load-more states. */
export function ActivityResults({
  events,
  next,
  failed,
  loadingMore,
  filtered,
  loadMore,
}: {
  events: ActivityEvent[] | null;
  next: unknown;
  failed: boolean;
  loadingMore: boolean;
  filtered: boolean;
  loadMore: () => void;
}) {
  return (
    <>
      <FormError>{failed ? t('activity.loadFailed') : ''}</FormError>
      {events === null ? (
        !failed && <ActivitySkeleton label={t('common.loading')} />
      ) : events.length === 0 ? (
        <EmptyNote>{filtered ? t('activity.emptyFiltered') : t('activity.empty')}</EmptyNote>
      ) : (
        <>
          <ActivityFeed events={events} />
          {next !== null && (
            <div>
              <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
                {t('activity.loadMore')}
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

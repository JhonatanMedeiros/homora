/** The events tab: changes on the network, gaps and incidents on one timeline. */
import { networkEventRoutes, type NetworkEvents } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { Density } from './density';
import { EventFilters } from './event-filters';
import { SourceNotes } from './source-notes';
import { Timeline } from './timeline';
import { useEventFilters } from './use-event-filters';

/** The first reading follows the consent closely; after it they come once a minute. */
const pollMs = (data: NetworkEvents | undefined) =>
  data?.sources.some((source) => source.consented && source.since === null) ? 5_000 : 30_000;

function Results({
  data,
  filters,
  onChanged,
}: {
  data: NetworkEvents;
  filters: ReturnType<typeof useEventFilters>;
  onChanged: () => void;
}) {
  const filtered = filters.category !== undefined || filters.device !== undefined;
  return (
    <>
      <SourceNotes sources={data.sources} category={filters.category} />
      <Density data={data} category={filters.category} filtered={filtered} />
      <div className="flex min-w-0 flex-col gap-3">
        {data.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t(filtered ? 'netevents.emptyFiltered' : 'netevents.empty')}
          </p>
        ) : null}
        <Timeline entries={data.entries} onChanged={onChanged} />
        {data.truncated && filters.canShowMore ? (
          <Button
            variant="outline"
            className="self-start pointer-coarse:h-11"
            onClick={filters.showMore}
          >
            {t('netevents.showMore')}
          </Button>
        ) : null}
        {data.truncated && !filters.canShowMore ? (
          <p className="text-sm text-muted-foreground">{t('netevents.limit')}</p>
        ) : null}
      </div>
    </>
  );
}

export function NetworkEventsView() {
  const filters = useEventFilters();
  const { period, category, device, limit } = filters;
  const events = useApiQuery(
    networkEventRoutes.list,
    { query: { period, category, device, limit } },
    { refetchInterval: pollMs, keepPrevious: true },
  );
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div>
        <h2 className="text-xl">{t('netevents.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('netevents.hint')}</p>
        <p className="text-sm text-muted-foreground">{t('netevents.retention')}</p>
      </div>
      <EventFilters filters={filters} devices={events.data?.devices ?? []} />
      {events.data && events.isError ? (
        <p role="alert" className="text-sm">
          {t('netevents.stale')}
        </p>
      ) : null}
      <Loaded query={events} failure={t('netevents.loadError')}>
        {(data) => (
          <Results data={data} filters={filters} onChanged={() => void events.refetch()} />
        )}
      </Loaded>
    </div>
  );
}

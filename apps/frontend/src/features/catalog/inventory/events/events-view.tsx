/** The events tab: changes on the network, gaps and incidents on one timeline. */
import { networkEventRoutes, type NetworkEvents } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { EventFilters } from './event-filters';
import { Results } from './event-results';
import { useEventFilters } from './use-event-filters';

/** The first reading follows the consent closely; after it they come once a minute. */
const pollMs = (data: NetworkEvents | undefined) =>
  data?.sources.some((source) => source.consented && source.since === null) ? 5_000 : 30_000;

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

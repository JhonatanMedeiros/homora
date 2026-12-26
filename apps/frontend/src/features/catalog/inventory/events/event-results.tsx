/** One answer: the day by the hour or the bars of a longer period, then the list. */
import type { NetworkEvents } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { DayView } from './day-view';
import { Density } from './density';
import { SourceNotes } from './source-notes';
import { Timeline } from './timeline';
import type { useEventFilters } from './use-event-filters';

export function Results({
  data,
  filters,
  onChanged,
}: {
  data: NetworkEvents;
  filters: ReturnType<typeof useEventFilters>;
  onChanged: () => void;
}) {
  const filtered = filters.category !== undefined || filters.device !== undefined;
  const list = (entries: NetworkEvents['entries']) => (
    <div className="flex min-w-0 flex-col gap-3">
      {data.entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t(filtered ? 'netevents.emptyFiltered' : 'netevents.empty')}
        </p>
      ) : null}
      <Timeline entries={entries} devices={data.devices} onChanged={onChanged} />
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
  );
  return (
    <>
      <SourceNotes sources={data.sources} category={filters.category} />
      {/* A day is read hour by hour; longer periods keep the bars. */}
      {filters.period === '24h' ? (
        <DayView data={data} category={filters.category}>
          {list}
        </DayView>
      ) : (
        <>
          <Density data={data} category={filters.category} filtered={filtered} />
          {list(data.entries)}
        </>
      )}
    </>
  );
}

import { ServiceCard } from '@/features/workspace/service-card';
import { t } from '@/i18n';
import type { useShellState } from './use-shell-state';

/** Enough cards to judge a theme on; a very large page does not need to be drawn twice. */
const LIMIT = 24;

/** The services of the page in use, as cards. The studio draws it inside an inert preview. */
export function StudioPagePreview({
  data,
  view,
}: {
  data: ReturnType<typeof useShellState>['data'];
  view: ReturnType<typeof useShellState>['viewPrefs']['view'];
}) {
  const services = data.categories
    .filter((category) => data.pageIdOf(category) === data.activePageId)
    .flatMap((category) => data.sortedIn(category))
    .slice(0, LIMIT);
  if (services.length === 0)
    return <p className="text-sm text-muted-foreground">{t('studio.yourPageEmpty')}</p>;
  return (
    <ul data-homora="service-grid" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {services.map((service) => (
        <ServiceCard
          key={service.id}
          service={service}
          status={data.statuses[service.id]}
          blocked={data.blockedIds.has(service.id)}
          list={view === 'list'}
          compact={view === 'tiles'}
          showDescription
          onEdit={() => {}}
        />
      ))}
    </ul>
  );
}

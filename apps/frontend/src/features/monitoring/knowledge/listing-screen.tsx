import { useSearchParams } from 'react-router';
import { ActivityView } from './activity-view';
import { InsightsView } from './insights/index';
import { LibraryView } from './library/index';
import { MemoryView } from './library/index';
import type { ListingViewName } from './paths';

/** The filters a link from Insights asks for. */
function memoryFilters(search: URLSearchParams) {
  const days = Number(search.get('days')) || undefined;
  const monitorId = Number(search.get('monitorId')) || undefined;
  return { days, monitorId };
}

/** One of the four views reached from the tabs. */
export function ListingScreen({ view }: { view: ListingViewName }) {
  const [search] = useSearchParams();
  if (view === 'library') return <LibraryView />;
  if (view === 'memory') return <MemoryView initial={memoryFilters(search)} />;
  if (view === 'insights') return <InsightsView />;
  return <ActivityView />;
}

import type { BrowseState } from '@/features/workspace/use-browse-state';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { HomeDrawer } from '@/features/workspace/home/home-drawer';
import { HomeHeader } from './home-header';
import { HomeSummary, HeartbeatLinksProvider } from '@/features/workspace/home/home-content';
import { useDetailsSelection } from '@/features/workspace/home/use-details-selection';
import { useHomeArea } from '@/features/workspace/use-home-area';
import { summaryContent } from '@/features/workspace/summary/summary-content';
import { usePendingProposals } from '@/features/agents/use-pending-proposals';
import { useOnboarding } from '@/features/settings/onboarding/use-onboarding';
import type { StatusFilter } from '@/features/workspace/status-filter-model';
import type { useServices } from '@/features/catalog/use-services';
import { t } from '@/i18n';

type Props = {
  data: ReturnType<typeof useServices>;
  browse: BrowseState;
  navigate: (path: string, replace?: boolean) => void;
  onEditService: (id: number, section?: 'access') => void;
};

/**
 * The Home: a grid of widgets, arranged per page. By default it opens with pinned
 * services, what needs attention and the health of everything. The cards live in Services.
 */
export function HomePage({ data, browse, navigate, onEditService }: Props) {
  const { services, pages, groupRows, activePageId } = data;
  const { uptimeRange, setUptimeRange, setArrange } = useViewPreferences();
  const area = useHomeArea(data, browse, uptimeRange);
  const { sources, health } = area;
  const pending = usePendingProposals('summary', true);
  const selection = useDetailsSelection(false);
  const sheetService = services.find((service) => service.id === selection.sheetId) ?? null;
  const toServices = () => navigate('/services');
  const toProbes = () => navigate('/manage/probes');
  const openEntry = (id: number) => {
    if (health.probeIds.has(id)) toProbes();
    else selection.open(id);
  };
  const showState = (filter: StatusFilter) => {
    browse.setStatusFilter(filter);
    setArrange('group');
    toServices();
  };
  const ready = data.loaded && !data.loadError;
  const empty = ready && health.entries.length === 0;
  // The checklist sits above the widgets; drawing them first would push them down.
  const { settled } = useOnboarding();
  const content =
    ready && !empty
      ? summaryContent({
          data,
          sources,
          health,
          area,
          range: uptimeRange,
          pending,
          openService: selection.open,
          openEntry,
          navigate,
          showState,
          showHost: (item) => {
            browse.setNodeFilter({ connectionId: item.connectionId, node: item.node });
            setArrange('host');
            toServices();
          },
        })
      : null;

  return (
    <section aria-label={t('nav.summary')} className="flex min-w-0 flex-col gap-4 md:gap-5">
      <HomeHeader
        data={data}
        area={area}
        range={uptimeRange}
        ready={ready}
        setupKnown={settled}
        empty={empty}
        navigate={navigate}
        onService={selection.open}
        onProbes={toProbes}
      />
      {ready && settled && (
        <HomeSummary
          key={activePageId}
          browse={browse}
          navigate={navigate}
          pageId={activePageId}
          pages={pages}
          groups={groupRows.map((group) => ({ name: group.name, pageId: group.pageId ?? null }))}
          content={content}
          openMonitor={(id, hasService, isHeartbeat) =>
            isHeartbeat
              ? navigate('/manage/heartbeats')
              : hasService
                ? selection.open(id)
                : toProbes()
          }
        />
      )}
      <HomeDrawer
        service={sheetService}
        data={data}
        area={area}
        range={uptimeRange}
        onRangeChange={setUptimeRange}
        onClose={selection.close}
        onShowMap={() => {
          selection.close();
          setArrange('map');
          toServices();
        }}
        onEditAccess={(id) => onEditService(id, 'access')}
      />
    </section>
  );
}

/** The route owns a single association subscription for all cards it renders. */
export function HomePageWithHeartbeats(props: Props) {
  return (
    <HeartbeatLinksProvider>
      <HomePage {...props} />
    </HeartbeatLinksProvider>
  );
}

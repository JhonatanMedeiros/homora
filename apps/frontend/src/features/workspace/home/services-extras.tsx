import { HomeProbes } from '@/features/workspace/probes/index';
import { PageWidgetList } from '@/features/workspace/widgets/page-widgets';
import { PinnedRow } from '@/features/workspace/organize/index';
import type { ServicesScreen } from './use-services-screen';

/** The pinned services, above the groups. */
export function ServicesPinned({ screen }: { screen: ServicesScreen }) {
  const { organizing, hostView, favoritesOnly, pinnedServices, statuses, blockedIds, details } =
    screen;
  if (
    organizing ||
    hostView ||
    favoritesOnly ||
    screen.awaitingWidgets ||
    screen.statusFilter !== 'all' ||
    screen.selected !== null ||
    screen.tagFilter
  )
    return null;
  return (
    <PinnedRow
      services={pinnedServices}
      statuses={statuses}
      blockedIds={blockedIds}
      onDetails={(service) => details.open(service.id)}
    />
  );
}

/** What closes the page: the probes, or the way to add a first widget. */
export function ServicesFooter({ screen }: { screen: ServicesScreen }) {
  const { navigate, railed, organizing, hostView, probeViews, widgetsInRail, hasWidgets } = screen;
  const { activePageId, widgets, mobile } = screen;
  if (screen.awaitingWidgets) return null;
  return (
    <>
      {!railed && !organizing && !hostView && (
        <HomeProbes probes={probeViews} onOpen={() => navigate('/manage/probes')} />
      )}
      {/* A page without widgets only offers to add one, after the services. */}
      {!hostView && !widgetsInRail && !hasWidgets && activePageId > 0 && (
        <PageWidgetList widgets={widgets} showAdd={!mobile || organizing} />
      )}
    </>
  );
}

import { WidgetStatusFilterContext } from '@/features/workspace/widgets/widget-host';
import { PageWidgetList } from '@/features/workspace/widgets/page-widgets';
import { WidgetsSection } from '@/features/workspace/widgets-section';

import { cn } from '@homora/ui/lib/utils';
import { StaleStatusAlert } from '@/features/catalog/stale-status-alert';
import { HealthPill } from '@/features/workspace/health-pill';
import { HomeSidebar } from '@/features/workspace/home/home-sidebar';
import { ServicePanel } from '@/features/workspace/home/service-panel';
import { PinnedRow } from '@/features/workspace/pinned-row';
import { ServiceDrawer } from '@/features/catalog/service-drawer';
import { HomeProbes } from '@/features/workspace/home-probes';
import { ServiceOptionsSheet } from '@/features/workspace/service-options-sheet';
import { FormError } from '@/components/form-error';
import { ServicePageOverlays } from '@/features/workspace/home/service-page-overlays';
import { OrganizeToggle } from '@/features/workspace/service-view-toolbar';
import { t } from '@/i18n';

import { useServicesScreen, type ServicesScreenProps } from './use-services-screen';
import { ServicesArrangements } from './services-arrangements';
import {
  ServicesCategoryFilter,
  ServicesHeader,
  ServicesNotices,
  ServicesTagFilter,
} from './services-sections';
import { ServicesGroupList, ServicesStates } from './services-states';

export type { FocusRequest } from '@/features/workspace/use-service-page-focus';

/** The Services view: service groups with status, filters, edit, and Organize mode. */
export function ServicesPage(props: ServicesScreenProps) {
  const screen = useServicesScreen(props);
  const {
    data,
    navigate,
    services,
    statuses,
    blockedIds,
    refresh,
    activePageId,
    resourceLinks,
    resourceReview,
    setResourceReview,
    mobile,
    setArrange,
    uptimeRange,
    setUptimeRange,
    widgetRail,
    setWidgetRail,
    widgetsOpen,
    setWidgetsOpen,
    sources,
    browse,
    statusFilter,
    setStatusFilter,
    favoritesOnly,
    organizing,
    hostView,
    hostData,
    groupError,
    removingGroup,
    setRemovingGroup,
    deleteGroup,
    suggestOpen,
    setSuggestOpen,
    categories,
    impacts,
    railed,
    panelled,
    widgetsInRail,
    details,
    selectedService,
    sheetService,
    widgets,
    hasWidgets,
    widgetsFirst,
    pinnedServices,
    acknowledge,
    health,
    probeViews,
    countsWithProbes,
    probeIds,
    probeStatusItems,
    panelService,
    detailsOf,
    toolbar,
  } = screen;
  const categoryFilter = <ServicesCategoryFilter screen={screen} />;

  const body = (
    <section
      aria-label={t('nav.services')}
      className={cn('flex flex-col gap-4 md:gap-6', organizing && 'pb-20 md:pb-0')}
    >
      <ServicesHeader screen={screen} />
      <HealthPill
        data={data}
        sources={sources}
        health={health}
        impacts={impacts}
        range={uptimeRange}
        onService={details.open}
        onProbes={() => navigate('/manage/probes')}
        onConnections={() => navigate('/manage/integrations')}
        onAcknowledge={(members, minutes) => void acknowledge(members, minutes)}
      />
      <StaleStatusAlert data={data} />
      <FormError>{groupError}</FormError>
      <ServicesNotices screen={screen} />

      <ServicesTagFilter screen={screen} />
      {!organizing && mobile && services.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{categoryFilter}</div>
          <ServiceOptionsSheet
            toolbar={toolbar}
            status={
              hostView
                ? undefined
                : {
                    selected: statusFilter,
                    counts: countsWithProbes,
                    onSelect: setStatusFilter,
                    probes: probeStatusItems.length,
                  }
            }
          />
        </div>
      )}
      {!organizing && mobile && services.length === 0 && (
        <OrganizeToggle organizing={organizing} onToggle={toolbar.onToggleOrganizing} />
      )}
      {!(mobile && !organizing) && categoryFilter}
      <ServicesArrangements screen={screen} />
      {!hostView && !widgetsInRail && hasWidgets && (
        <WidgetStatusFilterContext.Provider value={setStatusFilter}>
          <WidgetsSection
            open={widgetsOpen}
            onOpenChange={setWidgetsOpen}
            count={widgets.current.length}
          >
            <PageWidgetList widgets={widgets} showAdd={!mobile || organizing} />
          </WidgetsSection>
        </WidgetStatusFilterContext.Provider>
      )}
      {!organizing && !hostView && !favoritesOnly && (
        <PinnedRow
          services={pinnedServices}
          statuses={statuses}
          blockedIds={blockedIds}
          onDetails={(service) => details.open(service.id)}
        />
      )}
      <ServicesGroupList screen={screen} />
      <ServiceDrawer
        {...(sheetService
          ? detailsOf(sheetService)
          : { blocked: false, range: uptimeRange, onRangeChange: setUptimeRange })}
        service={sheetService}
        onClose={details.close}
      />
      <ServicePageOverlays
        services={services}
        suggestionsOpen={suggestOpen}
        onSuggestionsOpenChange={setSuggestOpen}
        onRefresh={refresh}
        onChooseHostManually={(service) => {
          setSuggestOpen(false);
          navigate(`/manage/services/${service.id}/edit`);
        }}
        resourceReviewId={resourceReview}
        resourceByService={resourceLinks.byService}
        onCloseResource={() => setResourceReview(null)}
        onReloadResource={resourceLinks.reload}
        removingGroup={removingGroup}
        onRemovingGroupChange={setRemovingGroup}
        onDeleteGroup={deleteGroup}
      />
      <ServicesStates screen={screen} />

      {!railed && !organizing && !hostView && (
        <HomeProbes probes={probeViews} onOpen={() => navigate('/manage/probes')} />
      )}
      {/* A page without widgets only offers to add one, after the services. */}
      {!hostView && !widgetsInRail && !hasWidgets && activePageId > 0 && (
        <PageWidgetList widgets={widgets} showAdd={!mobile || organizing} />
      )}
    </section>
  );
  // The dialogs stay mounted wherever the cards are drawn.
  if (!railed)
    return (
      <>
        {body}
        {widgets.dialogs}
      </>
    );
  return (
    <div
      className={cn(
        'grid grid-cols-[13rem_minmax(0,1fr)] gap-6',
        panelled && 'grid-cols-[13rem_minmax(0,1fr)_19rem]',
      )}
    >
      <HomeSidebar
        data={data}
        hostData={hostData}
        health={health}
        browse={browse}
        categories={categories.filter((name): name is string => typeof name === 'string')}
        onShowHosts={() => setArrange('host')}
        onProbes={() => navigate('/manage/probes')}
        organizing={organizing}
        widgets={{ shown: widgetRail, onToggle: () => setWidgetRail(!widgetRail) }}
      />
      {body}
      {widgets.dialogs}
      {panelled && (
        <ServicePanel
          windows={health.summary.windows}
          details={
            panelService && !(widgetsFirst && !selectedService) ? detailsOf(panelService) : null
          }
          onSelect={(id) => (probeIds.has(id) ? navigate('/manage/probes') : details.open(id))}
          onReviewProposals={() => navigate('/manage/agents')}
          showDetails={!widgetsFirst || selectedService !== null}
          onBack={widgetsFirst && selectedService ? details.close : undefined}
          top={
            widgetsInRail && activePageId > 0 && !(widgetsFirst && selectedService) ? (
              <aside aria-label={t('pageWidgets.title')} className="min-w-0 empty:hidden">
                <WidgetStatusFilterContext.Provider value={setStatusFilter}>
                  <PageWidgetList widgets={widgets} layout="rail" />
                </WidgetStatusFilterContext.Provider>
              </aside>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

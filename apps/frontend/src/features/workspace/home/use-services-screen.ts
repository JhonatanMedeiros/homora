import { usePageWidgets } from '@/features/workspace/widgets/use-page-widgets';
import { useEffect } from 'react';
import { deriveHealth } from '@/features/workspace/health/index';
import { defaultSelection, detailsFor } from '@/features/workspace/home/details-props';
import { useDetailsSelection } from '@/features/workspace/home/use-details-selection';
import { useHomeAttentionActions } from '@/features/workspace/use-home-attention-actions';

import { useServicesBase, type ServicesScreenProps } from './use-services-base';

export type { ServicesScreenProps } from './use-services-base';

/** The state and actions of the Services view; the sections read what they draw from it. */
export function useServicesScreen(props: ServicesScreenProps) {
  const base = useServicesBase(props);
  const { data, navigate, services, groupRows, pages, activePageId, mobile, view, setView } = base;
  const { arrange, setArrange, showDescriptions, setShowDescriptions, uptimeRange } = base;
  const {
    setUptimeRange,
    problemsFirst,
    widgetRail,
    wide,
    extraWide,
    sources,
    overview,
    statusFilter,
  } = base;
  const { favoritesOnly, organizing, setOrganizing, hostView, openForm, hostData } = base;
  const { cancelRename, setSuggestOpen, onPage, isDown, groups, statusCounts, impacts } = base;
  const { setConfirming } = base;
  // Wide Home: views and groups on the left, page widgets on the right.
  const railed = wide && !mobile && !hostView && services.length > 0;
  // The right detail/widget column docks only on ultrawide viewports so 1280px keeps cards roomy.
  const panelled = railed && extraWide && !organizing;
  const widgetsInRail = panelled && widgetRail;
  const details = useDetailsSelection(panelled);
  const selectedService = services.find((item) => item.id === details.selectedId) ?? null;
  const sheetService = services.find((item) => item.id === details.sheetId) ?? null;
  const widgets = usePageWidgets({
    pageId: activePageId,
    pages,
    layout: widgetsInRail ? 'rail' : 'strip',
    groups: groupRows.map((group) => ({ name: group.name, pageId: group.pageId ?? null })),
    openMonitor: (id, hasService, isHeartbeat) =>
      isHeartbeat
        ? navigate('/manage/heartbeats')
        : hasService
          ? details.open(id)
          : navigate('/manage/probes'),
  });
  const hasWidgets = widgets.current.length > 0;
  // Widgets above the groups would push the cards down, so both are drawn at once.
  const awaitingWidgets =
    !hostView && !widgetsInRail && !data.loadError && (!data.loaded || widgets.loading);
  // With widgets in the column, a chosen service takes their place until the person goes back.
  const widgetsFirst = widgetsInRail && hasWidgets;
  // 'Problems first' only reorders what is shown; it never changes the saved order of groups.
  const ordered =
    problemsFirst && !organizing
      ? groups
          .map((group, index) => ({ group, index, down: group.items.filter(isDown).length }))
          .sort((a, b) => (b.down > 0 ? 1 : 0) - (a.down > 0 ? 1 : 0) || a.index - b.index)
          .map(({ group }) =>
            // Inside a group the offline cards come first too; the saved order is untouched.
            Object.assign({}, group, {
              items: [...group.items].sort((a, b) => Number(isDown(b)) - Number(isDown(a))),
            }),
          )
      : groups;
  const pinnedServices = services
    .filter((service) => service.pinned)
    .sort((a, b) => (a.pinnedPosition ?? Infinity) - (b.pinnedPosition ?? Infinity));
  // The Favorites view keeps only pinned services, and drops groups left empty by that.
  const shownGroups =
    favoritesOnly && !organizing
      ? ordered
          .map((group) => ({ ...group, items: group.items.filter((item) => item.pinned) }))
          .filter((group) => group.items.length > 0)
      : ordered;
  const { togglePinned, acknowledge } = useHomeAttentionActions({
    data,
    attention: sources.attention,
    overview,
  });
  const health = deriveHealth(sources, {
    data,
    hostData,
    impacts,
    statusCounts,
    statusFilter,
    browsing: !organizing && !hostView,
  });
  const panelService =
    selectedService ??
    defaultSelection(
      services.filter((service) => onPage(service)),
      isDown,
      health.quietNow,
    );
  const detailsOf = (service: (typeof services)[number]) =>
    detailsFor(service, {
      data,
      sources,
      health,
      range: uptimeRange,
      onRangeChange: setUptimeRange,
      onTogglePinned: (item) => void togglePinned(item),
      onShowMap: () => {
        details.close();
        setArrange('map');
      },
      onAllowMonitoring: (item) => {
        details.close();
        openForm(item, 'access');
      },
    });
  const toolbar = {
    arrange,
    onArrangeChange: setArrange,
    view,
    onViewChange: setView,
    showDescriptions,
    onShowDescriptionsChange: setShowDescriptions,
    uptimeRange,
    onUptimeRangeChange: setUptimeRange,
    organizing,
    onToggleOrganizing: () => {
      setOrganizing(!organizing);
      setConfirming(null);
    },
    showHostSuggestions:
      hostData.connections.length > 0 && services.some((service) => !service.host),
    onHostSuggestions: () => setSuggestOpen(true),
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      cancelRename();
      setConfirming(null);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [cancelRename, setConfirming]);

  return {
    ...base,
    ...health,
    // The page model's test of a card being down, not the health summary's.
    isDown,
    railed,
    panelled,
    widgetsInRail,
    details,
    selectedService,
    sheetService,
    widgets,
    hasWidgets,
    awaitingWidgets,
    widgetsFirst,
    pinnedServices,
    shownGroups,
    acknowledge,
    panelService,
    detailsOf,
    toolbar,
    health,
  };
}

export type ServicesScreen = ReturnType<typeof useServicesScreen>;

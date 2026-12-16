import { useServicePageActions } from '@/features/workspace/use-service-page-actions';
import { useState } from 'react';
import { useDependencies } from '@/features/topology/use-dependencies';
import { useHealthSources } from '@/features/workspace/use-health-sources';
import { useBrowseState, type BrowseState } from '@/features/workspace/use-browse-state';
import { useServiceGroups } from '@/features/workspace/use-service-groups';
import { useServicePageModel } from '@/features/workspace/use-service-page-model';
import {
  useServicePageFocus,
  type FocusRequest,
} from '@/features/workspace/use-service-page-focus';
import type { useServices } from '@/features/catalog/use-services';
import { useServicesPreferences } from './use-services-preferences';
import { useServiceHosts } from './use-service-hosts';
import type { Service } from '@homora/shared';

/** What the Services view is given by its route. */
export type ServicesScreenProps = {
  formRoute: 'new' | number | null;
  navigate: (path: string, replace?: boolean) => void;
  onAddService: () => void;
  data: ReturnType<typeof useServices>;
  /** Set by the command palette: scroll to this service and highlight it briefly. */
  focusRequest?: FocusRequest | null;
  /** Called once the request was served, so remounting the page later does not scroll again. */
  onFocusHandled?: () => void;
  /** The sidebar's filters, kept above the views; the page keeps its own when none are given. */
  browse?: BrowseState;
  /** The form section to open on, when the form route asked for one. */
  formSection?: 'access';
};

export type { FocusRequest } from '@/features/workspace/use-service-page-focus';

/** The view's state, preferences, editor and the page model, before any layout. */

export function useServicesBase({
  data,
  onAddService,
  formRoute,
  navigate,
  focusRequest: requestedFocus,
  onFocusHandled: handledFocus,
  browse: sharedBrowse,
  formSection,
}: ServicesScreenProps) {
  const { services, groupRows, sortedIn, pages } = data;
  const { activePageId } = data;
  // Group view shows one page at a time; Host and Map views show every page.
  const paged = pages.length > 1;
  const {
    cardWidgets,
    resourceLinks,
    resourceReview,
    setResourceReview,
    topBar,
    mobile,
    viewPrefs,
    wide,
    extraWide,
    tagMap,
    reloadTags,
    tagFilter,
    setTagFilter,
  } = useServicesPreferences();
  const { view, setView, arrange, setArrange, showDescriptions, setShowDescriptions } = viewPrefs;
  const { uptimeRange, setUptimeRange, problemsFirst, widgetRail } = viewPrefs;
  const sources = useHealthSources(uptimeRange);
  const { overview } = sources;
  const ownBrowse = useBrowseState(activePageId);
  const browse = sharedBrowse ?? ownBrowse;
  const { statusFilter, selected, setSelected, favoritesOnly } = browse;
  const list = view === 'list';
  const deps = useDependencies();
  // "Open card in Services" from the map reuses the command palette's scroll-and-highlight.
  const [localFocus, setLocalFocus] = useState<FocusRequest | null>(null);
  const focusRequest = localFocus ?? requestedFocus;
  const onFocusHandled = () => {
    setLocalFocus(null);
    handledFocus?.();
  };
  const [organizing, setOrganizing] = useState(false);
  const focus = useServicePageFocus({
    services,
    focusRequest,
    onFocusHandled,
    setSelected,
    organizing,
    formRoute,
    loaded: data.loaded,
  });
  const { setSrNote, announce } = focus;
  const mapView = arrange === 'map';
  const hostList = arrange === 'host';
  const hostView = hostList || mapView;
  const hostData = useServiceHosts(services, hostView || formRoute !== null);
  // The card form follows the route; opening it from the page only says which section to show.
  const [asked, setAsked] = useState<{ route: 'new' | number; section?: 'access' }>();
  const openForm = (service?: Service, section?: 'access') => {
    setConfirming(null);
    setAsked({ route: service?.id ?? 'new', section });
    navigate(service ? `/manage/services/${service.id}/edit` : '/manage/services/new');
  };
  const askedSection = asked?.route === formRoute ? asked?.section : undefined;
  const groupActions = useServiceGroups({
    data,
    activePageId,
    announce,
    onSaved: () => setSelected(null),
  });
  const { cancelRename } = groupActions;
  const [suggestOpen, setSuggestOpen] = useState(false);
  // Dense tiles are the Home default; management and organize mode always show rows.
  const compact = view === 'tiles' && !organizing;
  const pageModel = useServicePageModel({
    data,
    hostData,
    dependencies: deps.dependencies,
    hostView,
    paged,
    selected,
    organizing,
    statusFilter,
    tagFilter,
    tags: tagMap,
    monitorSettings: overview?.settings,
    measurementReason: overview?.measurement?.reason,
  });
  const { onPage, isDown, groups, statusCounts, impacts, offline } = pageModel;

  const actions = useServicePageActions({
    data,
    sortedIn,
    announce,
    setSelected,
    setSrNote,
  });
  const { setConfirming } = actions;
  return {
    ...actions,
    ...data,
    ...sources,
    ...viewPrefs,
    ...browse,
    ...focus,
    ...groupActions,
    ...pageModel,
    actions,
    data,
    onAddService,
    formRoute,
    navigate,
    services,
    groupRows,
    sortedIn,
    pages,
    activePageId,
    paged,
    cardWidgets,
    resourceLinks,
    resourceReview,
    setResourceReview,
    topBar,
    mobile,
    view,
    setView,
    arrange,
    setArrange,
    showDescriptions,
    setShowDescriptions,
    uptimeRange,
    setUptimeRange,
    problemsFirst,
    widgetRail,
    wide,
    extraWide,
    sources,
    overview,
    tagMap,
    tagFilter,
    setTagFilter,
    browse,
    statusFilter,
    selected,
    setSelected,
    favoritesOnly,
    list,
    deps,
    setLocalFocus,
    organizing,
    setOrganizing,
    setSrNote,
    announce,
    mapView,
    hostList,
    hostView,
    formSection: askedSection ?? formSection,
    openForm,
    hostData,
    reloadTags,
    cancelRename,
    suggestOpen,
    setSuggestOpen,
    compact,
    onPage,
    isDown,
    groups,
    statusCounts,
    impacts,
    hostPaths: pageModel.hostPaths,
    offline,
  };
}

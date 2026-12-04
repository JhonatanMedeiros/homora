import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Service } from '@homora/shared';
import { type HostMapSelection } from '@/features/topology/use-host-map-diagram';
import { useIsMobile } from '@/hooks/use-mobile';
import { buildHostView, serviceImpact } from '@/features/topology/hosts';
import { layoutForViewport, layoutGroups } from '@/features/topology/map-layout';
import { PANEL_WIDTH } from '@/features/topology/host-map-selection-panel';
import { type MapGroupBy } from '@/features/topology/host-map-toolbar';
import { useHostMapViewport } from '@/features/topology/use-host-map-viewport';
import { useHostMapEditing } from '@/features/topology/use-host-map-editing';
import { useHostMapSuggestions } from '@/features/topology/use-host-map-suggestions';
import { useMapConnections } from '@/features/topology/use-host-map-prefs';
import { useHostMapArrangement } from '@/features/topology/use-host-map-arrangement';
import { arrangeLayout } from '@/features/topology/map-arrange';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import {
  groupTileView,
  mapView,
  type MapFilter,
  type MapView,
} from '@/features/topology/host-map-filter';
import { healthCompare, serviceHealth } from '@/features/topology/host-health';

import { EMPTY_VIEW, type Props } from './host-map-props';

/** What HostMap keeps between renders. */
export function useHostMapState({
  edit,
  cardDetails,
  dependencies = [],
  notes = {},
  services,
  connections,
  inventories,
  statuses,
  blockedIds,
  onRefresh,
  onListView,
  onHome,
  onOpenCard,
  onChangeHost,
  pageName,
  downSince,
  onAddService,
}: Props) {
  const mobile = useIsMobile();
  const preferences = useViewPreferences();
  const [openAnyway, setOpenAnyway] = useState(false);
  const [selection, setSelection] = useState<HostMapSelection>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [dropOver, setDropOver] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MapFilter>('all');
  const [chosenGroupBy, setGroupBy] = useState<MapGroupBy | null>(null);
  // Without a host inventory, grouping by host would put every service in one "Not linked" box.
  const groupBy =
    chosenGroupBy ??
    (connections.length === 0 && edit?.connectionsLoaded !== false ? 'group' : 'host');
  const arrangement = useHostMapArrangement(groupBy);
  const [connectionsOn, setConnectionsOn] = useMapConnections();
  const [overrides, setOverrides] = useState<Map<string, boolean>>(new Map());
  const search = useRef<HTMLInputElement>(null);

  const healthOf = useCallback(
    (service: Service) => serviceHealth(statuses[service.id], blockedIds.has(service.id)),
    [statuses, blockedIds],
  );
  const problemsFirst = filter === 'problems' || preferences.problemsFirst;
  const compare = useMemo(
    () => (problemsFirst ? healthCompare(healthOf) : undefined),
    [problemsFirst, healthOf],
  );
  const model = useMemo(
    () => buildHostView(services, connections, inventories, compare),
    [services, connections, inventories, compare],
  );
  const editing = useHostMapEditing({ edit, services, model });
  const suggestions = useHostMapSuggestions(services);
  const byGroup = groupBy === 'group';

  const baseView = mapView({
    model,
    services,
    healthOf,
    filter,
    query,
    collapseHealthy: preferences.collapseHealthy,
    overrides,
  });
  const view: MapView = byGroup
    ? (() => {
        const tiles = groupTileView(services, healthOf, filter, query);
        return {
          ...EMPTY_VIEW(services),
          counts: baseView.counts,
          matches: tiles.matches,
          dimmedServices: tiles.dimmed,
        };
      })()
    : baseView;
  // The collapsed set is rebuilt on each render, so the layout depends on its contents.
  const collapsedKey = [...baseView.collapsed].join('\n');
  const automatic = useMemo(() => {
    if (byGroup) {
      const ordered = compare ? [...services].sort(compare) : services;
      return layoutGroups(ordered, [...new Set(services.map((service) => service.category))]);
    }
    // The window minus the map's header, toolbar and zoom bar.
    return layoutForViewport(
      model,
      { collapsed: new Set(collapsedKey.split('\n')) },
      window.innerWidth - 48,
      window.innerHeight - 200,
    );
  }, [byGroup, compare, services, model, collapsedKey]);
  const layout = useMemo(
    () => arrangeLayout(automatic, arrangement.positions),
    [automatic, arrangement.positions],
  );

  const { viewport, content, moved, zoom, setZoom, visible, fit, reset, panTo, reveal, ...pan } =
    useHostMapViewport(layout);
  const impactOf = (service: Service) =>
    serviceImpact(
      service,
      statuses[service.id]?.status,
      blockedIds.has(service.id),
      connections,
      inventories,
    );

  const fullscreen = (!mobile || openAnyway) && services.length > 0;
  // The map takes the whole window, so the page behind it must not scroll.
  useEffect(() => {
    if (!fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [fullscreen]);

  const selectedService =
    selection?.kind === 'service' ? services.find((item) => item.id === selection.id) : undefined;
  const selectedGuest =
    selection?.kind === 'guest'
      ? layout.containers.flatMap((c) => c.guests).find((g) => g.group.key === selection.key)
      : undefined;
  const selectedNode = selectedGuest
    ? layout.containers.find((c) => c.guests.includes(selectedGuest))?.node
    : undefined;

  const layoutRef = useRef(layout);
  const revealRef = useRef(reveal);
  useEffect(() => {
    layoutRef.current = layout;
    revealRef.current = reveal;
  });
  // Bring the selected tile out from under the docked panel. Later layout edits must not pan again.
  useEffect(() => {
    if (!selection) return;
    const containers = layoutRef.current.containers;
    const revealAtSelection = revealRef.current;
    const rect =
      selection.kind === 'service'
        ? containers
            .flatMap((c) => [...c.guests.flatMap((g) => g.services), ...c.services])
            .find((item) => item.service.id === selection.id)
        : containers.flatMap((c) => c.guests).find((g) => g.group.key === selection.key);
    if (rect) revealAtSelection(rect, window.innerWidth >= 1280 ? PANEL_WIDTH : 0);
  }, [selection]);

  // "/" jumps to the search, like the rest of the app, unless a field already has the keys.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      search.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  // On phones the map is read-only even when opened anyway.
  const canEdit = Boolean(edit) && !mobile;
  const arranged = arrangement.positions !== null;
  const moves = mobile
    ? undefined
    : {
        // The automatic layout is centred in the canvas; an arranged one starts at its corner.
        offset: () => {
          const diagram = content.current;
          const frame = diagram?.parentElement;
          if (arranged || !diagram || !frame) return { x: 0, y: 0 };
          const padding = Number.parseFloat(getComputedStyle(frame).paddingLeft) || 0;
          const space =
            diagram.getBoundingClientRect().left - frame.getBoundingClientRect().left - padding;
          return { x: Math.max(0, space) / zoom, y: 0 };
        },
        preview: arrangement.preview,
        commit: arrangement.commit,
      };

  return {
    edit,
    cardDetails,
    dependencies,
    notes,
    services,
    connections,
    inventories,
    statuses,
    blockedIds,
    onRefresh,
    onListView,
    onHome,
    onOpenCard,
    onChangeHost,
    pageName,
    downSince,
    onAddService,
    mobile,
    preferences,
    openAnyway,
    setOpenAnyway,
    selection,
    setSelection,
    dragging,
    setDragging,
    dropOver,
    setDropOver,
    query,
    setQuery,
    filter,
    setFilter,
    setGroupBy,
    groupBy,
    arrangement,
    connectionsOn,
    setConnectionsOn,
    setOverrides,
    search,
    healthOf,
    model,
    editing,
    suggestions,
    byGroup,
    baseView,
    view,
    layout,
    viewport,
    content,
    moved,
    zoom,
    setZoom,
    visible,
    fit,
    reset,
    panTo,
    pan,
    impactOf,
    selectedService,
    selectedGuest,
    selectedNode,
    canEdit,
    arranged,
    moves,
  };
}

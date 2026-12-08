import { useRef, useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import type { MapFilter } from './host-map-filter';
import type { MapGroupBy } from './host-map-toolbar';
import type { Props } from './host-map-props';
import { useMapConnections } from './use-host-map-prefs';
import { useHostMapEditing } from './use-host-map-editing';
import { useHostMapLayout } from './use-host-map-layout';
import { useHostMapSuggestions } from './use-host-map-suggestions';
import { useHostMapView } from './use-host-map-view';
import { useHostMapViewport } from './use-host-map-viewport';
import { useHostMapWindow } from './use-host-map-window';
import type { HostMapSelection } from './use-host-map-diagram';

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
  const [connectionsOn, setConnectionsOn] = useMapConnections();
  const [overrides, setOverrides] = useState<Map<string, boolean>>(new Map());
  const search = useRef<HTMLInputElement>(null);

  const byGroup = groupBy === 'group';
  const { healthOf, compare, model, baseView, view, impactOf } = useHostMapView({
    services,
    connections,
    inventories,
    statuses,
    blockedIds,
    filter,
    query,
    byGroup,
    problemsFirst: preferences.problemsFirst,
    collapseHealthy: preferences.collapseHealthy,
    overrides,
  });
  const editing = useHostMapEditing({ edit, services, model });
  const suggestions = useHostMapSuggestions(services);
  const { layout, arrangement } = useHostMapLayout({
    groupBy,
    compare,
    services,
    model,
    collapsed: baseView.collapsed,
  });

  const { viewport, content, moved, zoom, setZoom, visible, fit, reset, panTo, reveal, ...pan } =
    useHostMapViewport(layout);
  const fullscreen = (!mobile || openAnyway) && services.length > 0;
  const selectedService =
    selection?.kind === 'service' ? services.find((item) => item.id === selection.id) : undefined;
  const selectedGuest =
    selection?.kind === 'guest'
      ? layout.containers.flatMap((c) => c.guests).find((g) => g.group.key === selection.key)
      : undefined;
  const selectedNode = selectedGuest
    ? layout.containers.find((c) => c.guests.includes(selectedGuest))?.node
    : undefined;

  useHostMapWindow({ fullscreen, search, selection, layout, reveal });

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

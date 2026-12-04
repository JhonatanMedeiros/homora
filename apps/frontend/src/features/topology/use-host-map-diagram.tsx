import { useRef, useState, type ReactNode } from 'react';
import type { Service } from '@homora/shared';
import { type MapContainer, type MapLayout } from '@/features/topology/map-layout';
import type { MapView } from '@/features/topology/host-map-filter';
import { type HealthOf } from '@/features/topology/host-health';
import type { Dependency } from '@/features/topology/dependencies';
import { edgePath, mapEdges } from '@/features/topology/map-edges';
import { useContainerDrag, type ContainerMoves } from '@/features/topology/use-container-drag';
import { useLinkDrag } from '@/features/topology/use-link-drag';
import type { ServiceStatus } from '@/lib/services';
import { t } from '@/i18n';

export type HostMapSelection =
  | { kind: 'service'; id: number }
  | { kind: 'guest'; key: string }
  | null;

/** What a loose tile shows under its name: the suggested guest, else the guest it runs on. */
export type TileNote = { text: string; tone?: 'suggestion' };

export type Props = {
  layout: MapLayout;
  zoom: number;
  services: Service[];
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  dependencies: Dependency[];
  healthOf: HealthOf;
  view: MapView;
  showConnections: boolean;
  selection: HostMapSelection;
  picking: number | null;
  dragging: number | null;
  dropOver: string | null;
  canEdit: boolean;
  /** Second line of a tile outside a guest. */
  noteOf: (service: Service) => TileNote | null;
  /** Controls drawn in the header of a container (for example "Find matches"). */
  containerActions: (container: MapContainer) => ReactNode;
  impactLabel: (service: Service) => string | null;
  onSelect: (selection: HostMapSelection) => void;
  onPick: (service: Service, dependsOnId: number) => void;
  onLink: (service: Service, host: NonNullable<Service['host']>, guestName: string) => void;
  onMarkExternal: (service: Service) => void;
  onToggleGuest: (key: string, collapsed: boolean) => void;
  onDragChange: (id: number | null) => void;
  onDropOver: (key: string) => void;
  onDropLeave: (key: string) => void;
  onDropClear: () => void;
  /** Absent when the map cannot be arranged (phones). */
  moves?: ContainerMoves;
  onStartPicking: (serviceId: number) => void;
  onEdit: (service: Service) => void;
};

export const guestState = (status: string) =>
  status === 'running'
    ? t('hosts.state.running')
    : status === 'stopped'
      ? t('hosts.state.stopped')
      : t('hosts.state.other');

/** What the diagram keeps between renders and works out before drawing. */
export function useHostMapDiagram({
  layout,
  zoom,
  services,
  statuses,
  blockedIds,
  dependencies,
  healthOf,
  view,
  showConnections,
  selection,
  picking,
  dragging,
  dropOver,
  canEdit,
  noteOf,
  containerActions,
  impactLabel,
  onSelect,
  onPick,
  onLink,
  onMarkExternal,
  onToggleGuest,
  onDragChange,
  onDropOver,
  onDropLeave,
  onDropClear,
  moves,
  onStartPicking,
  onEdit,
}: Props) {
  const placed = new Map(
    layout.containers
      .flatMap((container) => [
        ...container.guests.flatMap((guest) => guest.services),
        ...container.services,
      ])
      .map((item) => [item.service.id, item]),
  );
  const diagram = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const containerDrag = useContainerDrag(layout, zoom, moves);
  const linkDrag = useLinkDrag(diagram, zoom, (from, to) => {
    const service = services.find((item) => item.id === from);
    if (service) onPick(service, to);
  });
  const edges = showConnections
    ? mapEdges(placed, dependencies).map((edge) => ({
        ...edge,
        // The arrow points at what the service needs: red when that is down.
        broken: healthOf(placed.get(edge.dependsOnId)!.service) === 'down',
      }))
    : [];
  const focus =
    linkDrag.draft?.from ?? hovered ?? (selection?.kind === 'service' ? selection.id : null);
  const related = new Set(
    edges.flatMap((edge) =>
      edge.serviceId === focus
        ? [edge.dependsOnId]
        : edge.dependsOnId === focus
          ? [edge.serviceId]
          : [],
    ),
  );
  const draftFrom = linkDrag.draft && placed.get(linkDrag.draft.from);
  const draftPath =
    linkDrag.draft && draftFrom
      ? edgePath(draftFrom, { x: linkDrag.draft.x, y: linkDrag.draft.y, w: 0, h: 0 })
      : null;

  return {
    layout,
    zoom,
    services,
    statuses,
    blockedIds,
    healthOf,
    view,
    selection,
    picking,
    dragging,
    dropOver,
    canEdit,
    noteOf,
    containerActions,
    impactLabel,
    onSelect,
    onPick,
    onLink,
    onMarkExternal,
    onToggleGuest,
    onDragChange,
    onDropOver,
    onDropLeave,
    onDropClear,
    moves,
    onStartPicking,
    onEdit,
    diagram,
    hovered,
    setHovered,
    containerDrag,
    linkDrag,
    edges,
    focus,
    related,
    draftPath,
  };
}

export type DiagramBase = ReturnType<typeof useHostMapDiagram>;

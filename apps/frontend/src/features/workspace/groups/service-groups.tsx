import { useState, type DragEvent } from 'react';
import type { Incident, MonitorSettings, Service, UptimeRange } from '@homora/shared';
import { GroupSection } from '@/features/workspace/groups/group-section';
import { OrganizeRow } from '@/features/workspace/organize/index';
import { ServiceCard } from '@/features/workspace/cards/index';
import { statusBucket } from '@/features/workspace/filters/index';
import type { CardWidgetState } from '@/features/workspace/widgets/index';
import type { CardResource } from '@/features/integrations/use-resource-links';
import type { useServices } from '@/features/catalog/use-services';
import type { HostLabel, Impact } from '@/features/topology/hosts';
import type { ServiceStatus } from '@/lib/services';
import type { UptimeSummary } from '@homora/shared';

type Group = { category: string; items: Service[] };
type ServicesData = ReturnType<typeof useServices>;

type GroupData = {
  groups: Group[];
  services: Service[];
  groupRows: ServicesData['groupRows'];
  pages: ServicesData['pages'];
  allCategories: string[];
  pageIdOf: (category: string) => number;
  sortedIn: ServicesData['sortedIn'];
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  widgets: Record<number, CardWidgetState[]>;
  resourceLink: Record<number, CardResource>;
  uptime: Record<number, UptimeSummary>;
  uptimeRange: UptimeRange;
  /** Alert settings, the incident each service is in, maintenance windows and tags (all optional). */
  monitorSettings?: Record<number, MonitorSettings>;
  incidents?: Record<number, Incident>;
  maintenanceUntil?: Record<number, number>;
  tags?: Record<number, string[]>;
  impacts: Map<number, Impact>;
  dependencyNotes: Record<number, string>;
};

type GroupPresentation = {
  organizing: boolean;
  list: boolean;
  compact?: boolean;
  grid?: boolean;
  stale?: boolean;
  /** Groups with nothing wrong start collapsed ('Collapse healthy groups'). */
  collapseHealthy?: boolean;
  /** Services of a group that are down; healthy groups have none. */
  isDown?: (service: Service) => boolean;
  showDescriptions: boolean;
  revealServiceId?: number;
  revealNonce?: number;
  confirming: number | null;
  selectedIds?: ReadonlySet<number>;
};

type GroupActions = {
  onUptimeRangeChange: (range: UptimeRange) => void;
  onTag?: (tag: string) => void;
  hostOf: (service: Service) => HostLabel | null;
  onEditService: (service: Service) => void;
  /** Opens the details drawer; absent in management. */
  onDetails?: (service: Service) => void;
  onToggleSelect?: (serviceId: number) => void;
  onRemoveService: (service: Service) => void;
  onCancelRemoval: (serviceId: number) => void;
  onResource: (serviceId: number) => void;
  onPlaceService: (service: Service, position: number, total: number) => void;
  onMoveServiceToGroup: (service: Service, group: string) => void;
  onMoveGroup: (category: string, direction: -1 | 1) => void;
  onMoveGroupToPage: (group: ServicesData['groupRows'][number], pageId: number) => void;
  onSetGroupColumns: (group: ServicesData['groupRows'][number], columns: number | null) => void;
  onRenameGroup: (group: ServicesData['groupRows'][number]) => void;
  onRemoveGroup: (group: ServicesData['groupRows'][number]) => void;
};

type Props = { data: GroupData; presentation: GroupPresentation; actions: GroupActions };

/** Renders service groups and their cards or organization rows. State for drag/drop stays local. */
export function ServiceGroups({ data, presentation, actions }: Props) {
  const {
    groups,
    services,
    groupRows,
    pages,
    allCategories,
    pageIdOf,
    sortedIn,
    statuses,
    blockedIds,
    widgets,
    resourceLink,
    uptime,
    uptimeRange,
    monitorSettings,
    incidents,
    maintenanceUntil,
    tags,
    impacts,
    dependencyNotes,
  } = data;
  const {
    organizing,
    list,
    compact = false,
    grid = false,
    stale = false,
    collapseHealthy = false,
    isDown,
    showDescriptions,
    revealServiceId,
    revealNonce,
    confirming,
    selectedIds,
  } = presentation;
  const {
    onUptimeRangeChange,
    onTag,
    hostOf,
    onEditService,
    onDetails,
    onToggleSelect,
    onRemoveService,
    onCancelRemoval,
    onResource,
    onPlaceService,
    onMoveServiceToGroup,
    onMoveGroup,
    onMoveGroupToPage,
    onSetGroupColumns,
    onRenameGroup,
    onRemoveGroup,
  } = actions;
  const [dragging, setDragging] = useState<number | null>(null);
  const [dropOver, setDropOver] = useState<number | null>(null);
  const [dropGroup, setDropGroup] = useState<string | null>(null);

  const needsAttention = (service: Service) => {
    const bucket = statusBucket(
      statuses[service.id],
      monitorSettings?.[service.id],
      blockedIds.has(service.id),
    );
    return bucket === 'down' || bucket === 'degraded';
  };

  return groups.map(({ category, items }) => {
    const row = groupRows.find((group) => group.name === category);
    return (
      <GroupSection
        key={category}
        category={category}
        count={items.length}
        organizing={organizing}
        list={list}
        compact={compact}
        grid={grid}
        attention={grid ? items.filter((item) => needsAttention(item)).length : 0}
        autoCollapse={collapseHealthy && !!isDown && !items.some((item) => isDown?.(item) ?? false)}
        revealSignal={
          revealServiceId !== undefined && items.some((item) => item.id === revealServiceId)
            ? revealNonce
            : undefined
        }
        pages={pages}
        pageId={row?.pageId ?? undefined}
        onPage={(pageId) => row && onMoveGroupToPage(row, pageId)}
        canEdit={Boolean(row)}
        canRemove={!services.some((service) => service.category === category)}
        groupId={row?.id}
        columns={row?.columns}
        onColumns={(columns) => row && onSetGroupColumns(row, columns)}
        onRename={() => row && onRenameGroup(row)}
        onRemove={() => row && onRemoveGroup(row)}
        emptyDrop={{
          active: dragging !== null,
          over: dropGroup === category,
          onOver: () => setDropGroup(category),
          onLeave: () => setDropGroup((current) => (current === category ? null : current)),
          onDrop: () => {
            const dragged = services.find((item) => item.id === dragging);
            setDragging(null);
            setDropGroup(null);
            if (dragged && dragged.category !== category) onMoveServiceToGroup(dragged, category);
          },
        }}
        onMove={(direction) => onMoveGroup(category, direction)}
      >
        {items.map((service, index) => {
          if (organizing) {
            const dragProps = {
              onDragStart: (event: DragEvent) => {
                setDragging(service.id);
                event.dataTransfer.effectAllowed = 'move';
              },
              onDragEnd: () => {
                setDragging(null);
                setDropOver(null);
                setDropGroup(null);
              },
              onDragOver: (event: DragEvent) => {
                if (dragging !== null && dragging !== service.id) {
                  event.preventDefault();
                  setDropOver(service.id);
                }
              },
              onDrop: (event: DragEvent) => {
                event.preventDefault();
                const dragged = services.find((item) => item.id === dragging);
                setDragging(null);
                setDropOver(null);
                if (!dragged) return;
                if (dragged.category !== service.category) {
                  onMoveServiceToGroup(dragged, service.category);
                  return;
                }
                onPlaceService(
                  dragged,
                  sortedIn(service.category).findIndex((item) => item.id === service.id),
                  items.length,
                );
              },
            };
            return (
              <OrganizeRow
                key={service.id}
                service={service}
                otherGroups={allCategories.filter((name) => name !== service.category)}
                pageLabel={(name) =>
                  pages.length > 1
                    ? pages.find((page) => page.id === pageIdOf(name))?.name
                    : undefined
                }
                first={index === 0}
                last={index === items.length - 1}
                dragging={dragging === service.id}
                dropTarget={dropOver === service.id}
                onMove={(direction) => onPlaceService(service, index + direction, items.length)}
                onMoveToTop={() => onPlaceService(service, 0, items.length)}
                onMoveToGroup={(group) => onMoveServiceToGroup(service, group)}
                onEdit={() => onEditService(service)}
                confirmingRemoval={confirming === service.id}
                onRemove={() => onRemoveService(service)}
                onCancelRemoval={() => onCancelRemoval(service.id)}
                selected={selectedIds?.has(service.id)}
                onToggleSelect={onToggleSelect ? () => onToggleSelect(service.id) : undefined}
                dragProps={dragProps}
              />
            );
          }
          return (
            <ServiceCard
              key={service.id}
              service={service}
              status={statuses[service.id]}
              widgets={widgets[service.id]}
              resourceLink={resourceLink[service.id]}
              onResource={() => onResource(service.id)}
              uptime={uptime[service.id]}
              monitor={monitorSettings?.[service.id]}
              incident={incidents?.[service.id]}
              maintenanceUntil={maintenanceUntil?.[service.id]}
              tags={tags?.[service.id]}
              onTag={onTag}
              uptimeRange={uptimeRange}
              onUptimeRangeChange={onUptimeRangeChange}
              host={hostOf(service)}
              impact={impacts.get(service.id)}
              dependencyNote={dependencyNotes[service.id]}
              blocked={blockedIds.has(service.id)}
              list={list}
              compact={compact}
              grid={grid}
              stale={stale}
              showDescription={showDescriptions}
              onDetails={onDetails ? () => onDetails(service) : undefined}
              onEdit={() => onEditService(service)}
              otherGroups={allCategories.filter((name) => name !== service.category)}
              onMoveToGroup={(group) => onMoveServiceToGroup(service, group)}
            />
          );
        })}
      </GroupSection>
    );
  });
}

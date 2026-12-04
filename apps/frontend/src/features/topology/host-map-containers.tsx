import { GripVertical } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { MAP, type MapContainer } from '@/features/topology/map-layout';
import { nodeSummary, countHealth } from '@/features/topology/host-health';
import { HealthSummary, LoadMeters, NodeStateBadge } from '@/features/topology/host-map-parts';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

import type { DiagramBase } from './use-host-map-diagram';
import type { serviceRenderer } from './host-map-tiles';
import type { guestRenderer } from './host-map-guests';

/** Draws a container: its header, actions, guests and loose services. */
export function containerRenderer(
  base: DiagramBase,
  renderService: ReturnType<typeof serviceRenderer>,
  renderGuest: ReturnType<typeof guestRenderer>,
) {
  const {
    services,
    healthOf,
    view,
    dragging,
    dropOver,
    canEdit,
    containerActions,
    onMarkExternal,
    onDragChange,
    onDropOver,
    onDropLeave,
    onDropClear,
    moves,
    containerDrag,
  } = base;
  return (container: MapContainer) => {
    const { node } = container;
    const offline = node?.node.status === 'offline';
    const title = node
      ? node.node.name
      : container.kind === 'group'
        ? (container.title ?? '')
        : t(
            container.kind === 'notFound'
              ? 'hosts.view.notFound'
              : container.kind === 'unavailable'
                ? 'hosts.view.unavailable'
                : container.kind === 'external'
                  ? 'hosts.view.external'
                  : 'hosts.view.unlinked',
          );
    const counts = node
      ? nodeSummary(node, healthOf).counts
      : countHealth(
          container.services.map((item) => item.service),
          healthOf,
        );
    const dimmed = node
      ? view.dimmedNodes.has(node.key)
      : view.dimmedContainers.has(container.id) ||
        (container.kind === 'group' &&
          container.services.every((item) => view.dimmedServices.has(item.service.id)) &&
          container.services.length > 0);
    const droppable = container.kind === 'external' && canEdit && dragging !== null;
    const actions = containerActions(container);
    return (
      <section
        key={container.id}
        aria-label={title}
        style={{
          left: container.x,
          top: container.y,
          width: container.w,
          height: container.h,
        }}
        onDragOver={(event) => {
          if (!droppable) return;
          event.preventDefault();
          onDropOver(container.id);
        }}
        onDragLeave={() => onDropLeave(container.id)}
        onDrop={(event) => {
          if (!droppable) return;
          event.preventDefault();
          const service = services.find((item) => item.id === dragging);
          onDragChange(null);
          onDropClear();
          if (service) onMarkExternal(service);
        }}
        className={cn(
          'absolute rounded-xl border bg-card',
          offline && 'border-2 border-dashed border-destructive',
          !node && 'border-dashed',
          dimmed && 'bg-transparent text-muted-foreground',
          dropOver === container.id && 'border-2 border-primary bg-accent',
        )}
      >
        <div
          style={{ height: MAP.nodeHeader }}
          data-map-grip={moves ? '' : undefined}
          {...containerDrag.headerProps(container.id)}
          className={cn(
            'absolute inset-x-3 top-0 flex items-center justify-between gap-3',
            moves && 'left-5 cursor-move select-none',
          )}
        >
          {moves && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              data-map-grip=""
              aria-label={t('map.move', { name: title })}
              title={t('map.moveHint')}
              onKeyDown={containerDrag.onGripKeyDown(container.id)}
              className="absolute top-1/2 -left-4.5 h-7 w-4 shrink-0 -translate-y-1/2 cursor-move touch-none p-0 text-muted-foreground pointer-coarse:static pointer-coarse:size-11 pointer-coarse:translate-y-0"
            >
              <GripVertical />
            </Button>
          )}
          <h3 className="mr-auto flex min-w-0 flex-col gap-1 text-sm font-semibold">
            <span className="flex items-center gap-2">
              <span className="truncate">{title}</span>
              {node && <NodeStateBadge state={nodeSummary(node, healthOf).state} />}
            </span>
            <small className="flex items-center gap-1 truncate text-xs font-normal text-muted-foreground">
              <span className="shrink-0">
                {node
                  ? `${t('map.node.guests', { count: node.guests.length })} · ${t('hosts.view.services', { count: node.count })}`
                  : t('hosts.view.services', {
                      count: container.services.length,
                    })}
              </span>
              {offline ? (
                <span className="truncate text-destructive">
                  {' · '}
                  {t('hosts.view.affected', { count: node.count })}
                </span>
              ) : (
                counts.total > 0 &&
                (node || container.kind === 'group') && (
                  <>
                    {' · '}
                    <HealthSummary counts={counts} />
                  </>
                )
              )}
            </small>
          </h3>
          {node ? <LoadMeters metrics={node.node.metrics} disk className="justify-end" /> : actions}
        </div>
        {container.guests.map((guest) => renderGuest(guest, container.x, container.y))}
        {container.services.map((item) => renderService(item, container.x, container.y, true))}
      </section>
    );
  };
}

import { HostAddress } from '@/components/host-address';
import { Fragment } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { ServiceIcon } from '@/components/service-icon';
import { StatusLight } from '@/components/status-light';
import { type MapService } from '@/features/topology/map-layout';
import { type Health } from '@/features/topology/host-health';
import { HostMapTileMenu } from '@/features/topology/host-map-tile-menu';
import { describeStatus } from '@/lib/status-text';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

import { type DiagramBase } from './use-host-map-diagram';

/** Draws a service tile, with its links, dependencies and drop target. */
export function serviceRenderer(base: DiagramBase) {
  const {
    services,
    statuses,
    blockedIds,
    healthOf,
    view,
    selection,
    picking,
    canEdit,
    noteOf,
    impactLabel,
    onSelect,
    onPick,
    onDragChange,
    onDropClear,
    onStartPicking,
    onEdit,
    hovered,
    setHovered,
    linkDrag,
    related,
  } = base;
  return (item: MapService, parentX = 0, parentY = 0, loose = false) => {
    const { service } = item;
    const status = describeStatus(statuses[service.id], blockedIds.has(service.id));
    const selected = selection?.kind === 'service' && selection.id === service.id;
    const impact = impactLabel(service);
    const health: Health = healthOf(service);
    const dimmed = view.dimmedServices.has(service.id);
    const found = view.matches?.has(service.id) ?? false;
    const note = loose ? noteOf(service) : null;
    const latency = statuses[service.id]?.latencyMs;
    const healthy = health === 'ok' && status.state !== 'maintenance';
    const tile = (
      <Button
        data-service-id={service.id}
        onPointerEnter={() => setHovered(service.id)}
        onPointerLeave={() => setHovered(null)}
        onFocus={() => setHovered(service.id)}
        onBlur={() => setHovered(null)}
        type="button"
        variant="outline"
        aria-pressed={selected}
        aria-label={t('map.tile', {
          name: service.name,
          status: [status.label, impact].filter(Boolean).join(', '),
        })}
        draggable={canEdit && !service.host}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = 'link';
          event.dataTransfer.setData('text/plain', String(service.id));
          onDragChange(service.id);
        }}
        onDragEnd={() => {
          onDragChange(null);
          onDropClear();
        }}
        onClick={() => {
          const target = picking === null ? undefined : services.find((s) => s.id === picking);
          if (target && target.id !== service.id) onPick(target, service.id);
          else onSelect({ kind: 'service', id: service.id });
        }}
        style={{
          left: item.x - parentX,
          top: item.y - parentY,
          width: item.w,
          height: item.h,
        }}
        className={cn(
          'absolute z-20 flex items-center justify-between gap-2 px-2 text-left text-xs',
          selected && 'border-primary ring-2 ring-primary',
          related.has(service.id) && 'border-primary',
          found && !selected && 'border-primary',
          dimmed && 'border-dashed bg-transparent text-muted-foreground',
          !healthy && !dimmed && health === 'down' && 'border-destructive/60',
          !healthy && !dimmed && health === 'degraded' && 'border-warning/60',
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-md bg-secondary text-sm font-semibold"
          >
            <ServiceIcon icon={service.icon} name={service.name} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium" title={service.name}>
              {service.name}
            </span>
            {note &&
              (note.tone === 'suggestion' ? (
                <span
                  className="truncate text-[0.6875rem] font-normal text-accent-text"
                  title={note.text}
                >
                  {note.text}
                </span>
              ) : (
                <HostAddress url={service.url} className="text-[0.6875rem] font-normal" />
              ))}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {healthy && !loose && typeof latency === 'number' && (
            <span className="font-mono text-[0.6875rem] font-normal text-muted-foreground tabular-nums">
              {Math.round(latency)} ms
            </span>
          )}
          <StatusLight
            state={status.state}
            blocked={status.blocked}
            label={status.label}
            className="shrink-0 text-[0.6875rem]"
          />
        </span>
      </Button>
    );
    // The handle sits on the tile's edge, so it stays while the pointer moves from one to the other.
    const offered = hovered === service.id || selected || linkDrag.draft?.from === service.id;
    return (
      <Fragment key={service.id}>
        <HostMapTileMenu
          service={service}
          canEdit={canEdit}
          onDetails={() => onSelect({ kind: 'service', id: service.id })}
          onAddDependency={() => onStartPicking(service.id)}
          onEdit={() => onEdit(service)}
        >
          {tile}
        </HostMapTileMenu>
        {canEdit && (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            // A pointer shortcut: "Add dependency" in the details is the keyboard way.
            tabIndex={-1}
            aria-label={t('map.connect', { name: service.name })}
            title={t('map.connect', { name: service.name })}
            {...linkDrag.handleProps(service.id)}
            onPointerEnter={() => setHovered(service.id)}
            onPointerLeave={() => setHovered(null)}
            onClick={() => {
              if (!linkDrag.dragged.current) onStartPicking(service.id);
            }}
            style={{ left: item.x - parentX + item.w - 9, top: item.y - parentY + item.h / 2 - 9 }}
            className={cn(
              'absolute z-30 size-[18px] cursor-crosshair touch-none rounded-full p-0 pointer-coarse:hidden [&_svg]:size-3',
              !offered && 'pointer-events-none opacity-0',
            )}
          >
            <Plus />
          </Button>
        )}
      </Fragment>
    );
  };
}

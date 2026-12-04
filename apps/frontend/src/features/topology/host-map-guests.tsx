import type { serviceRenderer } from './host-map-tiles';
import { ChevronDown, ChevronRight, Container, Server } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { MAP, type MapGuest } from '@/features/topology/map-layout';
import { guestSummary } from '@/features/topology/host-health';
import { HealthSummary, LoadMeters } from '@/features/topology/host-map-parts';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

import { guestState, type DiagramBase } from './use-host-map-diagram';

/** Draws a guest box and the services running on it. */
export function guestRenderer(
  base: DiagramBase,
  renderService: ReturnType<typeof serviceRenderer>,
) {
  const {
    layout,
    services,
    healthOf,
    view,
    selection,
    dragging,
    dropOver,
    canEdit,
    onSelect,
    onLink,
    onToggleGuest,
    onDragChange,
    onDropOver,
    onDropLeave,
    onDropClear,
  } = base;
  return (guest: MapGuest, containerX: number, containerY: number) => {
    const { group } = guest;
    const selected = selection?.kind === 'guest' && selection.key === group.key;
    const summary = guestSummary(group, healthOf);
    const dimmed = view.dimmedGuests.has(group.key);
    const name = group.guest.name || t(`hosts.type.${group.guest.type}`);
    const TypeIcon = group.guest.type === 'qemu' ? Server : Container;
    return (
      <div
        key={group.key}
        role="group"
        aria-label={group.guest.name || String(group.guest.vmid)}
        style={{
          left: guest.x - containerX,
          top: guest.y - containerY,
          width: guest.w,
          height: guest.h,
        }}
        onDragOver={(event) => {
          if (dragging === null || !canEdit) return;
          event.preventDefault();
          onDropOver(group.key);
        }}
        onDragLeave={() => onDropLeave(group.key)}
        onDrop={(event) => {
          event.preventDefault();
          const service = services.find((item) => item.id === dragging);
          const node = layout.containers.find((container) =>
            container.guests.includes(guest),
          )?.node;
          onDragChange(null);
          onDropClear();
          if (!service || !node) return;
          onLink(
            service,
            {
              connectionId: node.connectionId,
              node: group.guest.node,
              vmid: group.guest.vmid,
              type: group.guest.type,
            },
            group.guest.name,
          );
        }}
        className={cn(
          'absolute rounded-lg border bg-muted/40',
          summary.problem && !dimmed && 'border-warning/70',
          dimmed && 'border-dashed bg-transparent',
          selected && 'ring-2 ring-primary',
          dropOver === group.key && 'border-2 border-dashed border-primary bg-accent',
        )}
      >
        <Button
          type="button"
          variant="ghost"
          aria-pressed={selected}
          onClick={() => onSelect({ kind: 'guest', key: group.key })}
          style={{ height: MAP.guestHeader - 6, width: guest.w - 40 }}
          className="absolute top-1 left-1 z-20 flex h-auto flex-col items-start justify-center gap-1 rounded-sm px-2 py-0 text-left text-xs pointer-coarse:h-auto"
        >
          <span
            className={cn(
              'flex w-full items-center gap-1.5 font-semibold',
              dimmed && 'text-muted-foreground',
            )}
          >
            <TypeIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{name}</span>
            {summary.counts.total > 0 && summary.problem && (
              <span className="shrink-0 rounded-full bg-warning px-1.5 py-px text-[0.625rem] font-semibold text-warning-foreground">
                {t('map.guest.online', {
                  online: summary.counts.ok,
                  total: summary.counts.total,
                })}
              </span>
            )}
          </span>
          <span className="w-full truncate font-mono text-[0.6875rem] font-normal text-muted-foreground">
            {group.guest.vmid} · {t(`hosts.type.${group.guest.type}`)} ·{' '}
            {guestState(group.guest.status)}
          </span>
          {guest.collapsed ? (
            <HealthSummary
              counts={summary.counts}
              className="w-full text-[0.6875rem] font-normal text-muted-foreground"
            />
          ) : (
            <LoadMeters metrics={group.guest.metrics} className="w-full font-normal" />
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-expanded={!guest.collapsed}
          aria-label={t(guest.collapsed ? 'map.guest.expand' : 'map.guest.collapse', { name })}
          className="absolute top-1.5 right-1 z-20 size-7 pointer-coarse:size-11"
          onClick={() => onToggleGuest(group.key, !guest.collapsed)}
        >
          {guest.collapsed ? <ChevronRight /> : <ChevronDown />}
        </Button>
        {guest.services.map((item) => renderService(item, guest.x, guest.y))}
      </div>
    );
  };
}

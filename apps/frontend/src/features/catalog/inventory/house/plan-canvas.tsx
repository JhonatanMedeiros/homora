/**
 * The drawing of one floor. Rooms, walls and access points are elements placed over the grid, so
 * they take focus, keys and touch as anything else on the page does.
 */
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import type { HouseContext, HouseFloor, HouseRoom } from '@homora/contracts';
import { HOUSE_LIMITS, type WallMaterial } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t, formatNumber } from '@/i18n';
import { DeviceIcon } from '../devices/index';
import { percent, type Bounds } from './plan-bounds';
import { PlanWalls } from './plan-walls';
import type { PlanDrag } from './use-plan-drag';

export type Equipment = HouseContext['equipment'][number];
export type Selection = { type: 'room' | 'point'; id: string } | null;

export type PlanEditing = {
  selection: Selection;
  onSelect: (selection: Selection) => void;
  drag: PlanDrag;
  onMoveRoom: (id: string, dx: number, dy: number) => void;
  onResizeRoom: (id: string, dx: number, dy: number) => void;
  onMovePoint: (assetUid: string, x: number, y: number) => void;
  onWall: (a: string, b: string, material: WallMaterial) => void;
};

/** The least size of a metre while editing. */
const EDIT_PX_PER_METRE = 26;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const arrows =
  (move: (dx: number, dy: number, shift: boolean) => void) => (event: KeyboardEvent) => {
    const direction = ARROWS[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    move(direction[0], direction[1], event.shiftKey);
  };

const area = (room: HouseRoom, bounds: Bounds) => ({
  left: percent(room.x, bounds.width),
  top: percent(room.y, bounds.height),
  width: percent(room.width, bounds.width),
  height: percent(room.height, bounds.height),
});

function RoomLabel({ name, detail }: { name: string; detail: string }) {
  return (
    <span className="pointer-events-none flex max-w-full flex-col items-center rounded bg-card/80 px-1 leading-tight">
      <span className="max-w-full truncate text-xs font-semibold">{name}</span>
      <span className="line-clamp-2 max-w-full text-xs text-muted-foreground">{detail}</span>
    </span>
  );
}

function Room({
  room,
  bounds,
  detail,
  edit,
}: {
  room: HouseRoom;
  bounds: Bounds;
  detail: string;
  edit?: PlanEditing;
}) {
  const frame =
    'absolute flex flex-col items-center justify-end overflow-hidden border-2 border-foreground/80 p-1 text-center';
  if (!edit)
    return (
      <div className={cn(frame, 'z-1')} style={area(room, bounds)}>
        <RoomLabel name={room.name} detail={detail} />
      </div>
    );
  const selected = edit.selection?.type === 'room' && edit.selection.id === room.id;
  const { step } = HOUSE_LIMITS;
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      data-room={room.id}
      aria-pressed={selected}
      aria-label={t('house.room.label', {
        name: room.name,
        width: formatNumber(room.width),
        height: formatNumber(room.height),
      })}
      className={cn(
        frame,
        // It is moved as it is dragged, so nothing here eases.
        'z-1 h-auto cursor-move gap-0 rounded-none font-normal whitespace-normal transition-none focus-visible:z-20',
        selected
          ? 'touch-none border-primary bg-primary/15 hover:bg-primary/20 dark:hover:bg-primary/20'
          : 'bg-muted/60 hover:bg-muted dark:hover:bg-muted',
      )}
      style={area(room, bounds)}
      onClick={() => edit.onSelect({ type: 'room', id: room.id })}
      onPointerDown={edit.drag.start({ type: 'room', id: room.id }, selected)}
      onKeyDown={arrows((dx, dy, shift) => {
        edit.onSelect({ type: 'room', id: room.id });
        (shift ? edit.onResizeRoom : edit.onMoveRoom)(room.id, dx * step, dy * step);
      })}
    >
      <RoomLabel name={room.name} detail={detail} />
    </Button>
  );
}

function Point({
  point,
  record,
  bounds,
  edit,
}: {
  point: HouseFloor['accessPoints'][number];
  record: Equipment | undefined;
  bounds: Bounds;
  edit?: PlanEditing;
}) {
  const name = record?.name ?? t('house.point.deleted');
  const reason = record ? record.unavailable : 'deleted';
  const style = { left: percent(point.x, bounds.width), top: percent(point.y, bounds.height) };
  const look = cn(
    'absolute z-20 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 bg-card',
    reason ? 'border-dashed border-muted-foreground' : 'border-primary',
  );
  const art = (
    <>
      <DeviceIcon
        icon={record?.icon ?? ''}
        name={name}
        // Placing it here says what it is, where its record does not.
        type={record?.deviceType ?? 'access-point'}
        className={cn('size-6 bg-transparent', reason && 'opacity-40')}
      />
      {reason ? (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full bg-warning text-xs leading-none font-bold text-warning-foreground"
        >
          !
        </span>
      ) : null}
    </>
  );
  const title = reason ? `${name}: ${t(`house.reason.${reason}`)}` : name;
  if (!edit)
    return (
      <div className={look} style={style} title={title} aria-hidden="true">
        {art}
      </div>
    );
  const selected = edit.selection?.type === 'point' && edit.selection.id === point.assetUid;
  const step = HOUSE_LIMITS.accessPointStep;
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      data-point={point.assetUid}
      aria-pressed={selected}
      aria-label={
        reason
          ? t('house.point.labelUnavailable', { name, reason: t(`house.reason.${reason}`) })
          : t('house.point.label', { name })
      }
      title={title}
      className={cn(
        look,
        'cursor-move transition-none pointer-coarse:size-11',
        selected && 'touch-none ring-2 ring-primary',
      )}
      style={style}
      onClick={() => edit.onSelect({ type: 'point', id: point.assetUid })}
      onPointerDown={edit.drag.start({ type: 'point', id: point.assetUid }, selected)}
      onKeyDown={arrows((dx, dy) => {
        edit.onSelect({ type: 'point', id: point.assetUid });
        edit.onMovePoint(point.assetUid, point.x + dx * step, point.y + dy * step);
      })}
    >
      {art}
    </Button>
  );
}

function Handle({ room, bounds, edit }: { room: HouseRoom; bounds: Bounds; edit: PlanEditing }) {
  return (
    <span
      aria-hidden="true"
      data-handle=""
      className="absolute z-20 size-5 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize touch-none rounded-full border-2 border-card bg-primary pointer-coarse:size-8"
      style={{
        left: percent(room.x + room.width, bounds.width),
        top: percent(room.y + room.height, bounds.height),
      }}
      onPointerDown={edit.drag.start({ type: 'size', id: room.id }, true)}
    />
  );
}

type Props = Omit<ComponentProps<'div'>, 'children'> & {
  floor: HouseFloor;
  bounds: Bounds;
  equipment: ReadonlyMap<string, Equipment>;
  /** The second line of a room. */
  detail: (room: HouseRoom) => string;
  edit?: PlanEditing;
  /** Drawn under the rooms. */
  under?: ReactNode;
};

export function PlanCanvas({
  floor,
  bounds,
  equipment,
  detail,
  edit,
  under,
  className,
  style,
  ...props
}: Props) {
  const selected =
    edit?.selection?.type === 'room'
      ? floor.rooms.find((room) => room.id === edit.selection!.id)
      : undefined;
  const grid = 'linear-gradient(to right, var(--border) 1px, transparent 1px)';
  const rows = 'linear-gradient(to bottom, var(--border) 1px, transparent 1px)';
  return (
    <div className="overflow-x-auto rounded-md border bg-card p-4">
      <div
        {...props}
        data-plan=""
        role="group"
        aria-label={t('house.plan', { floor: floor.name })}
        className={cn('relative w-full select-none [-webkit-touch-callout:none]', className)}
        style={{
          ...style,
          aspectRatio: `${bounds.width} / ${bounds.height}`,
          ...(edit && {
            // On a narrow screen the plan scrolls in its frame instead of shrinking under a finger.
            minWidth: bounds.width * EDIT_PX_PER_METRE,
            backgroundImage: `${grid}, ${rows}`,
            backgroundSize: `${percent(1, bounds.width)} ${percent(1, bounds.height)}`,
          }),
        }}
      >
        {under}
        {floor.rooms.map((room) => (
          <Room key={room.id} room={room} bounds={bounds} detail={detail(room)} edit={edit} />
        ))}
        <PlanWalls floor={floor} bounds={bounds} onChange={edit?.onWall} />
        {floor.accessPoints.map((point) => (
          <Point
            key={point.assetUid}
            point={point}
            record={equipment.get(point.assetUid)}
            bounds={bounds}
            edit={edit}
          />
        ))}
        {selected ? <Handle room={selected} bounds={bounds} edit={edit!} /> : null}
      </div>
    </div>
  );
}

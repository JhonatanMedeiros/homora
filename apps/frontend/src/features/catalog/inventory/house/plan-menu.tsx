/**
 * Shortcuts of the editor, by what is under the pointer or has the focus. Everything here is also
 * in the panel or the toolbar beside the plan.
 */
import { useRef, useState, type MouseEvent, type ReactElement } from 'react';
import { Link } from 'react-router';
import { ArrowLeftRight, ExternalLink, Plus, Ruler, Trash2, Undo2, Wifi } from 'lucide-react';
import type { HouseFloor } from '@homora/contracts';
import { wallKey, wallMaterials, WALL_MATERIALS, type WallMaterial } from '@homora/shared';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@homora/ui/context-menu';
import { t } from '@/i18n';
import { assetPath } from '../paths';
import type { Bounds } from './plan-bounds';
import type { Equipment } from './plan-canvas';

type At = { x: number; y: number };
type Target =
  | { type: 'room'; id: string; at: At }
  | { type: 'wall'; a: string; b: string }
  | { type: 'point'; id: string }
  | { type: 'empty'; at: At };

function targetOf(event: MouseEvent<HTMLElement>, bounds: Bounds): Target {
  const rect = event.currentTarget.getBoundingClientRect();
  const at = {
    x: ((event.clientX - rect.left) / (rect.width || 1)) * bounds.width,
    y: ((event.clientY - rect.top) / (rect.height || 1)) * bounds.height,
  };
  const found = (event.target as Element).closest<HTMLElement>(
    '[data-room], [data-wall], [data-point]',
  );
  const data = found?.dataset ?? {};
  if (data.room) return { type: 'room', id: data.room, at };
  if (data.wall) return { type: 'wall', a: data.a!, b: data.b! };
  if (data.point) return { type: 'point', id: data.point };
  return { type: 'empty', at };
}

export type PlanMenuActions = {
  canUndo: boolean;
  undo: () => void;
  addRoom: (at: At) => void;
  swapRoom: (id: string) => void;
  /** Selects the room and moves the focus to its measures. */
  measureRoom: (id: string) => void;
  removeRoom: (id: string) => void;
  place: (assetUid: string, at: At) => void;
  removePoint: (assetUid: string) => void;
  setWall: (a: string, b: string, material: WallMaterial) => void;
  /** The menu took over a press on the plan. */
  opened: () => void;
};

type Props = {
  floor: HouseFloor;
  bounds: Bounds;
  equipment: ReadonlyMap<string, Equipment>;
  /** Equipment that could be placed; empty when none or the floor is full. */
  candidates: readonly Equipment[];
  actions: PlanMenuActions;
  /** The plan; it gets the handlers that tell the menu what was pressed. */
  children: (handlers: {
    onPointerDownCapture: (event: MouseEvent<HTMLElement>) => void;
    onContextMenuCapture: (event: MouseEvent<HTMLElement>) => void;
  }) => ReactElement;
};

export function PlanMenu({ floor, bounds, equipment, candidates, actions, children }: Props) {
  const pressed = useRef<Target>({ type: 'empty', at: { x: 0, y: 0 } });
  const [target, setTarget] = useState<Target>(pressed.current);
  /** An element to focus once the menu has closed, in place of the one that opened it. */
  const next = useRef<(() => void) | null>(null);
  const read = (event: MouseEvent<HTMLElement>) => {
    pressed.current = targetOf(event, bounds);
  };
  const roomName = (id: string) => floor.rooms.find((room) => room.id === id)?.name ?? '';

  const title =
    target.type === 'room'
      ? roomName(target.id)
      : target.type === 'wall'
        ? t('house.wall.name', { a: roomName(target.a), b: roomName(target.b) })
        : target.type === 'point'
          ? (equipment.get(target.id)?.name ?? t('house.point.deleted'))
          : floor.name;

  return (
    <ContextMenu
      onOpenChange={(open) => {
        if (!open) return;
        setTarget(pressed.current);
        actions.opened();
      }}
    >
      <ContextMenuTrigger asChild>
        {children({ onPointerDownCapture: read, onContextMenuCapture: read })}
      </ContextMenuTrigger>
      {/* A context menu opens to one side of the finger and does not slide sideways, so on a
          phone it takes at most half the width. */}
      <ContextMenuContent
        aria-label={title}
        className="max-md:max-w-[calc(50vw-0.75rem)] max-md:min-w-0"
        onCloseAutoFocus={(event) => {
          if (!next.current) return;
          event.preventDefault();
          next.current();
          next.current = null;
        }}
      >
        <p className="truncate px-2 py-1 text-xs text-muted-foreground" aria-hidden="true">
          {title}
        </p>
        {target.type === 'room' ? (
          <>
            <ContextMenuSub>
              <ContextMenuSubTrigger disabled={candidates.length === 0}>
                <Wifi aria-hidden="true" />
                {t('house.point.placeHere')}
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="max-h-72 max-md:max-w-[50vw] max-md:min-w-0">
                {candidates.map((item) => (
                  <ContextMenuItem
                    key={item.uid}
                    onSelect={() => actions.place(item.uid, target.at)}
                  >
                    <span className="truncate">{item.name}</span>
                  </ContextMenuItem>
                ))}
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuItem onSelect={() => actions.swapRoom(target.id)}>
              <ArrowLeftRight aria-hidden="true" />
              {t('house.room.swap')}
            </ContextMenuItem>
            <ContextMenuItem
              onSelect={() => {
                const id = target.id;
                next.current = () => actions.measureRoom(id);
              }}
            >
              <Ruler aria-hidden="true" />
              {t('house.room.measures')}
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem variant="destructive" onSelect={() => actions.removeRoom(target.id)}>
              <Trash2 aria-hidden="true" />
              {t('house.room.remove')}
            </ContextMenuItem>
          </>
        ) : null}
        {target.type === 'wall' ? (
          <ContextMenuRadioGroup
            value={wallMaterials(floor.walls)(target.a, target.b)}
            onValueChange={(value) => actions.setWall(target.a, target.b, value as WallMaterial)}
            key={wallKey(target.a, target.b)}
          >
            {WALL_MATERIALS.map((material) => (
              <ContextMenuRadioItem key={material} value={material}>
                {t(`house.wall.${material}`)}
              </ContextMenuRadioItem>
            ))}
          </ContextMenuRadioGroup>
        ) : null}
        {target.type === 'point' ? (
          <>
            {equipment.has(target.id) ? (
              <ContextMenuItem asChild>
                <Link to={assetPath(target.id)}>
                  <ExternalLink aria-hidden="true" />
                  {t('house.point.open')}
                </Link>
              </ContextMenuItem>
            ) : null}
            <ContextMenuItem variant="destructive" onSelect={() => actions.removePoint(target.id)}>
              <Trash2 aria-hidden="true" />
              {t('house.point.remove')}
            </ContextMenuItem>
          </>
        ) : null}
        {target.type === 'empty' ? (
          <>
            <ContextMenuItem onSelect={() => actions.addRoom(target.at)}>
              <Plus aria-hidden="true" />
              {t('house.room.addHere')}
            </ContextMenuItem>
            <ContextMenuItem disabled={!actions.canUndo} onSelect={actions.undo}>
              <Undo2 aria-hidden="true" />
              {t('inventory.diagrams.undo')}
            </ContextMenuItem>
          </>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  );
}

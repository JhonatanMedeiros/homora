/** The plan being edited: drawing, dragging and the shortcuts over it. */
import { Plus } from 'lucide-react';
import type { HouseFloor } from '@homora/contracts';
import { HOUSE_LIMITS } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { dragChange, spotForRoom } from './house-model';
import { planBounds } from './plan-bounds';
import { PlanCanvas, type Equipment } from './plan-canvas';
import { PlanMenu } from './plan-menu';
import { WIDTH_FIELD } from './room-fields';
import type { HouseEditing } from './use-house-editor';
import type { PlanActions } from './use-plan-actions';
import { usePlanDrag } from './use-plan-drag';

export function PlanEditor({
  editor,
  floor,
  equipment,
  actions,
}: {
  editor: HouseEditing;
  floor: HouseFloor;
  equipment: ReadonlyMap<string, Equipment>;
  actions: PlanActions;
}) {
  // Bounds come from the stored floor, so the drawing does not rescale under a finger.
  const bounds = planBounds(floor, 2, { width: 12, height: 8 });
  const drag = usePlanDrag(bounds.width, (offset) => editor.change(dragChange(floor, offset)));
  const shown = drag.offset
    ? (dragChange(floor, drag.offset)([floor]).find((item) => item.uid === floor.uid) ?? floor)
    : floor;
  const spot = spotForRoom(floor);
  const full = floor.accessPoints.length >= HOUSE_LIMITS.accessPoints;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" disabled={!spot} onClick={() => actions.add()}>
          <Plus data-icon="inline-start" />
          {t('house.room.add')}
        </Button>
        {spot ? null : (
          <p className="m-0 text-sm text-muted-foreground">
            {floor.rooms.length >= HOUSE_LIMITS.rooms
              ? t('house.room.limit', { count: HOUSE_LIMITS.rooms })
              : t('house.room.noSpace')}
          </p>
        )}
      </div>
      <PlanMenu
        floor={floor}
        bounds={bounds}
        equipment={equipment}
        candidates={full ? [] : actions.candidates}
        actions={{
          canUndo: editor.canUndo,
          undo: editor.undo,
          addRoom: actions.add,
          swapRoom: actions.swap,
          measureRoom: (id) => {
            actions.selectRoom(id);
            // The field is drawn by the panel once the room is selected.
            requestAnimationFrame(() => document.getElementById(WIDTH_FIELD)?.focus());
          },
          removeRoom: actions.remove,
          place: actions.place,
          removePoint: actions.unplace,
          setWall: actions.wall,
          opened: drag.interrupt,
        }}
      >
        {(handlers) => (
          <PlanCanvas
            floor={shown}
            bounds={bounds}
            equipment={equipment}
            detail={(room) => t('house.room.size', { width: room.width, height: room.height })}
            tabIndex={-1}
            onContextMenuCapture={handlers.onContextMenuCapture}
            onPointerDownCapture={(event) => {
              drag.press();
              handlers.onPointerDownCapture(event);
            }}
            onPointerMove={drag.track}
            onPointerUp={drag.finish}
            onPointerCancel={drag.cancel}
            onClickCapture={drag.swallowClick}
            edit={{
              selection: actions.selection,
              onSelect: actions.select,
              drag,
              onMoveRoom: actions.moveRoom,
              onResizeRoom: actions.resizeRoom,
              onMovePoint: actions.movePoint,
              onWall: actions.wall,
            }}
          />
        )}
      </PlanMenu>
      <p className="m-0 text-sm text-muted-foreground">{t('house.editHint')}</p>
    </div>
  );
}

/** Editing one floor: the plan with its shortcuts, and the same actions as panels beside it. */
import type { HouseFloor, InventoryLocation } from '@homora/contracts';
import type { Equipment } from './plan-canvas';
import { PlanEditor } from './plan-editor';
import { PointPanel } from './point-panel';
import { RoomPanel } from './room-panel';
import type { HouseEditing } from './use-house-editor';
import { usePlanActions } from './use-plan-actions';

export function HouseEditor({
  editor,
  floor,
  equipment,
  locations,
}: {
  editor: HouseEditing;
  floor: HouseFloor;
  equipment: ReadonlyMap<string, Equipment>;
  locations: readonly InventoryLocation[];
}) {
  const actions = usePlanActions(editor, floor, equipment);
  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <PlanEditor editor={editor} floor={floor} equipment={equipment} actions={actions} />
      <div className="flex min-w-0 flex-col gap-4">
        <RoomPanel
          floor={floor}
          room={actions.selectedRoom}
          locations={locations}
          onSelect={actions.selectRoom}
          onPatch={actions.patch}
          onSwap={actions.swap}
          onRemove={actions.remove}
          onWall={actions.wall}
        />
        <PointPanel
          floor={floor}
          equipment={equipment}
          candidates={actions.candidates}
          selected={actions.selection?.type === 'point' ? actions.selection.id : undefined}
          onSelect={actions.selectPoint}
          onPlace={actions.place}
          onMove={actions.movePoint}
          onRemove={actions.unplace}
        />
      </div>
    </div>
  );
}

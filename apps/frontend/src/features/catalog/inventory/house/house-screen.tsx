/** The plan once everything it shows has been read. */
import { useState } from 'react';
import type { House, HouseContext, InventoryLocation } from '@homora/contracts';
import { HOUSE_BANDS, type HouseBand } from '@homora/shared';
import { EmptyHouse } from './empty-house';
import { FloorBar } from './floor-bar';
import { HouseEditor } from './house-editor';
import { HouseStatus } from './house-status';
import { ModeSwitch, type Mode } from './mode-switch';
import { SignalView } from './signal-view';
import { useFloors } from './use-floors';
import { useHouseEditor } from './use-house-editor';

export function HouseScreen({
  house,
  context,
  locations,
}: {
  house: House;
  context: HouseContext;
  locations: readonly InventoryLocation[];
}) {
  const editor = useHouseEditor(house);
  const { floors } = editor;
  // Chosen on arrival, so that drawing the first room does not leave the editor.
  const [mode, setMode] = useState<Mode>(() =>
    !editor.dirty && floors.some((item) => item.rooms.length > 0) ? 'signal' : 'edit',
  );
  const [band, setBand] = useState<HouseBand>(HOUSE_BANDS[0]);
  const { floor, show, start, edit } = useFloors(editor);
  const equipment = new Map(context.equipment.map((item) => [item.uid, item]));
  const changed = editor.dirty || editor.canUndo || editor.outdated;

  if (!floor)
    return (
      <div className="flex min-w-0 flex-col gap-4">
        {changed ? <HouseStatus editor={editor} /> : null}
        <EmptyHouse
          locations={locations}
          onStart={() => {
            setMode('edit');
            start();
          }}
        />
      </div>
    );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ModeSwitch mode={mode} band={band} onMode={setMode} onBand={setBand} />
      {mode === 'edit' || changed ? <HouseStatus editor={editor} /> : null}
      <FloorBar
        floors={floors}
        current={floor}
        onShow={show}
        edit={mode === 'edit' ? edit : undefined}
      />
      {mode === 'edit' ? (
        <HouseEditor
          key={floor.uid}
          editor={editor}
          floor={floor}
          equipment={equipment}
          locations={locations}
        />
      ) : (
        <SignalView floor={floor} band={band} equipment={equipment} measured={context.measured} />
      )}
    </div>
  );
}

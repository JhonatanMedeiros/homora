/** Which floor is on screen, and the changes to the floors themselves. */
import { useState } from 'react';
import { t } from '@/i18n';
import { newId } from '@/lib/ids';
import {
  addFloor,
  emptyFloor,
  freeName,
  moveFloor,
  newRoom,
  removeFloor,
  renameFloor,
  spotForRoom,
} from './house-model';
import type { HouseEditing } from './use-house-editor';

export function useFloors(editor: HouseEditing) {
  const { floors } = editor;
  const [shown, show] = useState<string | null>(null);
  return {
    floor: floors.find((item) => item.uid === shown) ?? floors[0],
    show,
    /** The first floor comes with a room, so there is something to move. */
    start: () => {
      const first = emptyFloor(newId(), t('house.floor.ground'));
      first.rooms.push(newRoom(first, spotForRoom(first)!));
      editor.change(addFloor(first));
    },
    edit: {
      add: () => {
        const added = emptyFloor(
          newId(),
          freeName(
            floors.map((item) => item.name),
            (number) => t('house.floor.numbered', { number }),
          ),
        );
        editor.change(addFloor(added));
        show(added.uid);
      },
      rename: (uid: string, name: string) => editor.change(renameFloor(uid, name)),
      move: (uid: string, by: number) => editor.change(moveFloor(uid, by)),
      remove: (uid: string) => {
        const index = floors.findIndex((item) => item.uid === uid);
        show(floors[index - 1]?.uid ?? floors[index + 1]?.uid ?? null);
        editor.change(removeFloor(uid));
      },
    },
  };
}

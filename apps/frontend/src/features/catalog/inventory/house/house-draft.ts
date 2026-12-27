/**
 * The copy of the plan being edited. It is kept outside the components so that leaving the screen
 * can be asked about and undone.
 */
import { useSyncExternalStore } from 'react';
import type { House, HouseFloor } from '@homora/contracts';
import { holdUnsavedWork } from '@/lib/unsaved-work';
import { t } from '@/i18n';
import { editingHistory, type EditHistory, type EditHistoryAction } from '../diagram-editor/index';

const history = editingHistory((house: House) => house.floors);
let draft: EditHistory<HouseFloor[]> | null = null;
const listeners = new Set<() => void>();

function set(next: EditHistory<HouseFloor[]> | null) {
  draft = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const houseDirty = () => draft !== null && draft.drawing !== draft.saved;
export const discardHouseDraft = () => set(null);
export const openHouseDraft = (house: House) => set(history.open(house));
export function editHouseDraft(action: EditHistoryAction<HouseFloor[], House>) {
  if (draft) set(history.edit(draft, action));
}
export const useHouseDraft = () => useSyncExternalStore(subscribe, () => draft);

holdUnsavedWork({
  isDirty: houseDirty,
  discard: discardHouseDraft,
  warning: () => t('house.discardWarning'),
});

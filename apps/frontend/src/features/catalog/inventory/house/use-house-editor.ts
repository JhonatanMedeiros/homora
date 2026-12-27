import { useEffect } from 'react';
import { inventoryHouseRoutes, type House, type HouseFloor } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n';
import { useInventoryAction } from '../use-inventory';
import { editHouseDraft, openHouseDraft, useHouseDraft } from './house-draft';
import { planToSave, type Change } from './house-model';

/** The plan on screen: the copy being edited, and how it is stored. */
export function useHouseEditor(latest: House) {
  const draft = useHouseDraft();
  const dirty = draft !== null && draft.drawing !== draft.saved;
  // A copy with nothing to lose follows what the server holds. A renamed location or a deleted
  // record changes the plan without moving its version, so the content is compared too.
  const stale =
    draft === null ||
    (!dirty &&
      latest.version >= draft.version &&
      JSON.stringify(latest.floors) !== JSON.stringify(draft.saved));
  useEffect(() => {
    if (stale) openHouseDraft(latest);
  }, [stale, latest]);
  const save = useInventoryAction(
    async (sent: HouseFloor[]) => ({
      sent,
      house: await api.request(inventoryHouseRoutes.save, {
        body: { version: draft!.version, floors: planToSave(sent) },
      }),
    }),
    {
      success: t('inventory.saved'),
      onSuccess: ({ sent, house }) => editHouseDraft({ type: 'saved', sent, stored: house }),
    },
  );
  const floors = stale ? latest.floors : draft.drawing;
  return {
    floors,
    dirty: !stale && dirty,
    /** Someone else saved since this copy was opened. */
    outdated: !stale && !save.isPending && latest.version > draft.version,
    canUndo: !stale && draft.past.length > 0,
    canRedo: !stale && draft.future.length > 0,
    save,
    change: (change: Change) => editHouseDraft({ type: 'change', change }),
    undo: () => editHouseDraft({ type: 'undo' }),
    redo: () => editHouseDraft({ type: 'redo' }),
    reload: () => {
      save.reset();
      openHouseDraft(latest);
    },
    submit: () => save.mutate(floors),
  };
}
export type HouseEditing = ReturnType<typeof useHouseEditor>;

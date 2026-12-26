import {
  inventoryLocationRoutes,
  type InventoryLocation,
  type LocationRemoval,
} from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import type { FieldSpec, FieldValues } from '../records/index';
import { Loaded } from '../section';
import { useInventoryAction } from '../use-inventory';
import { placeName } from './use-locations';

/** A place cannot move inside itself, so it and its contents are not offered as parents. */
const inside = (place: InventoryLocation, other: InventoryLocation) =>
  other.path.length >= place.path.length &&
  place.path.every((name, index) => other.path[index] === name);

function fields(all: readonly InventoryLocation[], own?: InventoryLocation): FieldSpec[] {
  return [
    { name: 'name', label: t('inventory.name'), required: true, maxLength: 120 },
    {
      name: 'parent',
      label: t('inventory.places.parent'),
      type: 'select',
      options: [
        { value: '', label: t('inventory.none') },
        ...all
          .filter((other) => !own || !inside(own, other))
          .map((other) => ({ value: other.uid, label: placeName(other.path) })),
      ],
    },
    { name: 'note', label: t('inventory.notes'), type: 'textarea', maxLength: 4000 },
  ];
}

const bodyOf = (values: FieldValues) => ({
  name: values.name!.trim(),
  parentUid: values.parent || null,
  note: values.note ?? '',
});

export function AddLocation({ all }: { all: readonly InventoryLocation[] }) {
  return (
    <FormDialog
      trigger={t('inventory.places.add')}
      title={t('inventory.places.add')}
      success={t('inventory.saved')}
      fields={fields(all)}
      initial={{}}
      submit={(values) => api.request(inventoryLocationRoutes.create, { body: bodyOf(values) })}
    />
  );
}

export function EditLocation({
  place,
  all,
}: {
  place: InventoryLocation;
  all: readonly InventoryLocation[];
}) {
  const label = t('inventory.editNamed', { name: place.name });
  const moves = all.filter((other) => other.uid !== place.uid && inside(place, other));
  return (
    <FormDialog
      trigger={t('inventory.edit')}
      triggerLabel={label}
      title={label}
      description={
        moves.length > 0
          ? t('inventory.places.movesAlong', {
              names: moves.map((other) => other.name).join(', '),
            })
          : undefined
      }
      success={t('inventory.saved')}
      fields={fields(all, place)}
      initial={{ name: place.name, parent: place.parentUid ?? '', note: place.note }}
      submit={(values) =>
        api.request(inventoryLocationRoutes.update, {
          params: { uid: place.uid },
          body: { ...bodyOf(values), version: place.version },
        })
      }
    />
  );
}

function RemovalEffects({ removal }: { removal: LocationRemoval }) {
  const moved = [...removal.places, ...removal.racks, ...removal.assets];
  return (
    <>
      <p className="text-sm">
        {moved.length === 0
          ? t('inventory.places.holdsNothing')
          : removal.parent
            ? t('inventory.places.movesUp', { names: moved.join(', '), parent: removal.parent })
            : t('inventory.places.movesOut', { names: moved.join(', ') })}
      </p>
      {removal.planRooms > 0 ? (
        <p className="text-sm">{t('inventory.places.planRooms', { count: removal.planRooms })}</p>
      ) : null}
    </>
  );
}

export function RemoveLocation({ place }: { place: InventoryLocation }) {
  const preview = useApiQuery(
    inventoryLocationRoutes.removal,
    { params: { uid: place.uid } },
    { enabled: false },
  );
  const remove = useInventoryAction(
    () =>
      api.request(inventoryLocationRoutes.remove, {
        params: { uid: place.uid },
        body: { fingerprint: preview.data!.fingerprint },
      }),
    { success: t('inventory.saved') },
  );
  const label = t('inventory.deleteNamed', { name: place.name });
  return (
    <ConfirmDialog
      trigger={t('inventory.delete')}
      triggerLabel={label}
      title={label}
      description={t('inventory.places.removeHint')}
      confirm={t('inventory.delete')}
      destructive
      disabled={!preview.data}
      action={{
        ...remove,
        mutate: (done) => remove.mutate(null, { onSuccess: done }),
        reset: () => {
          remove.reset();
          void preview.refetch();
        },
      }}
    >
      <Loaded query={preview}>{(data) => <RemovalEffects removal={data} />}</Loaded>
    </ConfirmDialog>
  );
}

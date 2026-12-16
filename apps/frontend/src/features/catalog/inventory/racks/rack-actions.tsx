import { inventoryRackRoutes, type Rack } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import { parseUnit } from '../locations/index';
import type { FieldSpec, FieldValues } from '../records/index';
import { useInventoryAction } from '../use-inventory';
import { useLocationOptions } from '../locations/index';

const fields = (locations: readonly { value: string; label: string }[]): FieldSpec[] => [
  { name: 'name', label: t('inventory.name'), required: true, maxLength: 120 },
  {
    name: 'heightU',
    label: t('inventory.racks.height'),
    required: true,
    inputMode: 'numeric',
  },
  {
    name: 'location',
    label: t('inventory.location'),
    type: 'select',
    options: [{ value: '', label: t('inventory.none') }, ...locations],
  },
];

const bodyOf = (values: FieldValues) => ({
  name: values.name!.trim(),
  heightU: parseUnit(values.heightU),
  locationUid: values.location || null,
});

export function AddRack() {
  const locations = useLocationOptions();
  return (
    <FormDialog
      trigger={t('inventory.racks.add')}
      title={t('inventory.racks.add')}
      success={t('inventory.saved')}
      fields={fields(locations)}
      initial={{ heightU: '42' }}
      submit={async (values) => api.request(inventoryRackRoutes.create, { body: bodyOf(values) })}
    />
  );
}

export function EditRack({ rack }: { rack: Rack }) {
  const locations = useLocationOptions();
  return (
    <FormDialog
      trigger={t('inventory.edit')}
      title={t('inventory.editNamed', { name: rack.name })}
      success={t('inventory.saved')}
      fields={fields(locations)}
      initial={{
        name: rack.name,
        heightU: String(rack.heightU),
        location: rack.locationUid ?? '',
      }}
      submit={async (values) =>
        api.request(inventoryRackRoutes.update, {
          params: { uid: rack.uid },
          body: { ...bodyOf(values), version: rack.version },
        })
      }
    />
  );
}

export function RemoveRack({ rack, onRemoved }: { rack: Rack; onRemoved: () => void }) {
  const remove = useInventoryAction(
    () => api.request(inventoryRackRoutes.remove, { params: { uid: rack.uid } }),
    { success: t('inventory.saved'), onSuccess: onRemoved },
  );
  return (
    <ConfirmDialog
      trigger={t('inventory.delete')}
      title={t('inventory.deleteNamed', { name: rack.name })}
      description={t('inventory.racks.removeHint')}
      confirm={t('inventory.delete')}
      destructive
      disabled={rack.usedU > 0}
      action={{ ...remove, mutate: (done) => remove.mutate(null, { onSuccess: done }) }}
    />
  );
}

import { inventoryDiagramRoutes } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import { useInventoryAction } from '../use-inventory';

export function AddDiagram({ onAdded }: { onAdded: (uid: string) => void }) {
  return (
    <FormDialog
      trigger={t('inventory.diagrams.add')}
      title={t('inventory.diagrams.add')}
      fields={[{ name: 'name', label: t('inventory.name'), required: true, maxLength: 120 }]}
      initial={{}}
      submit={async (values) => {
        const created = await api.request(inventoryDiagramRoutes.create, {
          body: { name: values.name!.trim() },
        });
        onAdded(created.uid);
      }}
    />
  );
}

export function RemoveDiagram({
  diagram,
  onRemoved,
}: {
  diagram: { uid: string; name: string };
  onRemoved: () => void;
}) {
  const remove = useInventoryAction(
    () => api.request(inventoryDiagramRoutes.remove, { params: { uid: diagram.uid } }),
    { success: t('inventory.saved'), onSuccess: onRemoved },
  );
  return (
    <ConfirmDialog
      trigger={t('inventory.delete')}
      title={t('inventory.deleteNamed', { name: diagram.name })}
      description={t('inventory.diagrams.removeHint')}
      confirm={t('inventory.delete')}
      destructive
      action={{ ...remove, mutate: (done) => remove.mutate(null, { onSuccess: done }) }}
    />
  );
}

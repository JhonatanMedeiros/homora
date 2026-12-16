import { inventoryAssetRoutes, type Asset } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { FormDialog } from '../form-dialog';

export function DuplicateButton({
  asset,
  onDuplicated,
}: {
  asset: Asset;
  onDuplicated: (copy: Asset) => void;
}) {
  return (
    <FormDialog
      trigger={t('inventory.duplicateAction')}
      title={t('inventory.duplicateAction')}
      description={t('inventory.duplicateHint')}
      fields={[{ name: 'name', label: t('inventory.name'), required: true }]}
      initial={{ name: t('inventory.copyName', { name: asset.name }) }}
      submitLabel={t('inventory.duplicateAction')}
      submit={async (values) => {
        const copy = await api.request(inventoryAssetRoutes.duplicate, {
          params: { uid: asset.uid },
          body: { name: values.name! },
        });
        onDuplicated(copy);
      }}
    />
  );
}

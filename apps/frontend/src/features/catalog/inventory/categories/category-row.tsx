import { inventoryCategories, type InventoryCategory } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { fieldsFrom, fieldsText } from './category-fields';
import { formFields } from './category-form';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import { categoryName, fieldLabel, kindName } from '../labels';
import { useInventoryAction } from '../use-inventory';

export function CategoryRow({ category }: { category: InventoryCategory }) {
  const remove = useInventoryAction(
    () => api.request(inventoryCategories.remove, { params: { uid: category.uid } }),
    { success: t('inventory.deleted') },
  );
  const name = categoryName(category);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0">
      <div className="min-w-0">
        <p className="font-medium break-words">{name}</p>
        <p className="text-sm break-words text-muted-foreground">
          {[
            kindName(category.kind),
            t('inventory.results', { count: category.assetCount }),
            category.fields.map((field) => fieldLabel(field)).join(', '),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="flex gap-2">
        <FormDialog
          trigger={t('inventory.edit')}
          triggerLabel={t('inventory.editNamed', { name })}
          title={t('inventory.editNamed', { name })}
          fields={formFields(false)}
          initial={{ name: category.name, fields: fieldsText(category.fields) }}
          success={t('inventory.saved')}
          submit={(values) =>
            api.request(inventoryCategories.update, {
              params: { uid: category.uid },
              body: {
                name: values.name!.trim(),
                kind: category.kind,
                fields: fieldsFrom(values.fields ?? '', category.fields),
                version: category.version,
              },
            })
          }
        />
        <ConfirmDialog
          trigger={t('inventory.delete')}
          triggerLabel={t('inventory.deleteNamed', { name })}
          title={t('inventory.deleteNamed', { name })}
          description={t('inventory.categories.deleteHint')}
          confirm={t('inventory.delete')}
          destructive
          disabled={category.assetCount > 0}
          action={{ ...remove, mutate: (done) => remove.mutate(null, { onSuccess: done }) }}
        />
      </div>
    </li>
  );
}

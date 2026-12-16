import { inventoryCategories } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { fieldsFrom } from './category-fields';
import { formFields } from './category-form';
import { CategoryRow } from './category-row';
import { FormDialog } from '../form-dialog';
import { Loaded, Section } from '../section';

export function CategoriesView() {
  const query = useApiQuery(inventoryCategories.list);
  return (
    <Section
      title={t('inventory.view.categories')}
      actions={
        <FormDialog
          trigger={t('inventory.categories.add')}
          title={t('inventory.categories.add')}
          fields={formFields(true)}
          initial={{ name: '', kind: 'equipment', fields: '' }}
          success={t('inventory.saved')}
          submit={(values) =>
            api.request(inventoryCategories.create, {
              body: {
                name: values.name!.trim(),
                kind: values.kind as 'equipment' | 'component',
                fields: fieldsFrom(values.fields ?? '', []),
              },
            })
          }
        />
      }
    >
      <Loaded query={query}>
        {(data) => (
          <ul>
            {data.categories.map((category) => (
              <CategoryRow key={category.uid} category={category} />
            ))}
          </ul>
        )}
      </Loaded>
      <p className="text-sm text-muted-foreground">{t('inventory.categories.hint')}</p>
    </Section>
  );
}

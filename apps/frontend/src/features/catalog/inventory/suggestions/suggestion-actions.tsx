import {
  inventoryCategories,
  inventorySuggestionRoutes,
  type Suggestion,
  type SuggestionApply,
} from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { FormDialog } from '../form-dialog';
import { categoryName } from '../labels';
import type { FieldSpec, FieldValues } from '../records/index';
import { useChoices } from '../use-choices';

type Props = { connectionId: number; item: Suggestion };

/** One box per field that would change, showing what is there and what would replace it. */
const diffFields = (item: Suggestion): FieldSpec[] =>
  item.fields.map((field) => ({
    name: `field:${field.field}`,
    label: t('inventory.suggestions.change', {
      field: t(`inventory.suggestions.field.${field.field}`),
      current: field.current ?? t('inventory.unknown'),
      proposed: field.proposed,
    }),
    type: 'checkbox',
  }));

const confirmField = (): FieldSpec => ({
  name: 'physical',
  label: t('inventory.suggestions.physical'),
  type: 'checkbox',
});

function apply(
  { connectionId, item }: Props,
  values: FieldValues,
  more: Pick<SuggestionApply, 'action' | 'assetUid' | 'name' | 'categoryUid'>,
) {
  return api.request(inventorySuggestionRoutes.apply, {
    body: {
      connectionId,
      externalId: item.externalId,
      fingerprint: item.fingerprint,
      fields: item.fields
        .map((field) => field.field)
        .filter((field) => values[`field:${field}`] === 'true'),
      confirmPhysical: values.physical === 'true',
      ...more,
    },
  });
}

export function CreateFromSuggestion(props: Props) {
  const categories = useApiQuery(inventoryCategories.list).data?.categories ?? [];
  const equipment = categories.filter((category) => category.kind === 'equipment');
  const memory = props.item.fields.find((field) => field.field === 'memory');
  const label = t('inventory.suggestions.create');
  return (
    <FormDialog
      trigger={label}
      triggerLabel={t('inventory.suggestions.createNamed', { name: props.item.label })}
      title={t('inventory.suggestions.createNamed', { name: props.item.label })}
      success={t('inventory.saved')}
      submitLabel={label}
      fields={[
        { name: 'name', label: t('inventory.name'), required: true, maxLength: 120 },
        {
          name: 'category',
          label: t('inventory.category'),
          type: 'select',
          required: true,
          options: equipment.map((item) => ({ value: item.uid, label: categoryName(item) })),
        },
        ...(memory
          ? [
              {
                name: 'field:memory',
                label: t('inventory.suggestions.record', { value: memory.proposed }),
                type: 'checkbox' as const,
              },
            ]
          : []),
        { ...confirmField(), required: true },
      ]}
      initial={{ name: props.item.label, 'field:memory': memory ? 'true' : '' }}
      submit={(values) =>
        apply(props, values, {
          action: 'create',
          name: values.name!.trim(),
          categoryUid: values.category,
        })
      }
    />
  );
}

export function LinkSuggestion(props: Props) {
  const equipment = useChoices().filter((item) => item.kind === 'equipment');
  const label = t('inventory.suggestions.link');
  return (
    <FormDialog
      trigger={label}
      triggerLabel={t('inventory.suggestions.linkNamed', { name: props.item.label })}
      title={t('inventory.suggestions.linkNamed', { name: props.item.label })}
      description={t('inventory.suggestions.linkHint')}
      success={t('inventory.saved')}
      submitLabel={label}
      fields={[
        {
          name: 'asset',
          label: t('inventory.racks.item'),
          type: 'select',
          required: true,
          options: equipment.map((item) => ({ value: item.uid, label: item.name })),
        },
        ...props.item.fields.map((field) => ({
          name: `field:${field.field}`,
          label: t('inventory.suggestions.replaceWith', {
            field: t(`inventory.suggestions.field.${field.field}`),
            proposed: field.proposed,
          }),
          type: 'checkbox' as const,
        })),
        { ...confirmField(), required: true },
      ]}
      initial={{}}
      submit={(values) => apply(props, values, { action: 'link', assetUid: values.asset })}
    />
  );
}

export function UpdateFromSuggestion(props: Props) {
  const label = t('inventory.suggestions.review');
  return (
    <FormDialog
      trigger={label}
      triggerLabel={t('inventory.suggestions.reviewNamed', { name: props.item.label })}
      title={t('inventory.suggestions.reviewNamed', { name: props.item.label })}
      description={t('inventory.suggestions.reviewHint')}
      success={t('inventory.saved')}
      fields={diffFields(props.item)}
      initial={{}}
      submit={(values) => apply(props, values, { action: 'update' })}
    />
  );
}

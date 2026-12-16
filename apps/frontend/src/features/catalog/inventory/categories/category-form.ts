import { ASSET_KINDS } from '@homora/shared';
import { t } from '@/i18n/index';
import { kindName } from '../labels';

export const formFields = (creating: boolean) => [
  { name: 'name', label: t('inventory.name'), required: creating, maxLength: 120 },
  ...(creating
    ? [
        {
          name: 'kind',
          label: t('inventory.filter.kind'),
          type: 'select' as const,
          options: ASSET_KINDS.map((value) => ({ value, label: kindName(value) })),
        },
      ]
    : []),
  {
    name: 'fields',
    label: t('inventory.categories.fields'),
    type: 'textarea' as const,
    hint: t('inventory.categories.fieldsHint'),
  },
];

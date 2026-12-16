import type { InventoryCategory } from '@homora/contracts';
import { ASSET_LIFECYCLES, INVENTORY_LIMITS, type AssetKind } from '@homora/shared';
import { t } from '@/i18n/index';
import { categoryName, currencyOptions, lifecycleName } from '../labels';
import type { FieldSpec } from '../records/index';

type Choice = { value: string; label: string };

const text = (name: string, label: string): FieldSpec => ({
  name,
  label,
  maxLength: INVENTORY_LIMITS.text,
});

/** Only a name and a category are required; the rest can be filled in later. */
export function mainFields(
  categories: readonly InventoryCategory[],
  kind?: AssetKind,
): FieldSpec[] {
  return [
    {
      name: 'name',
      label: t('inventory.name'),
      required: true,
      maxLength: INVENTORY_LIMITS.name,
    },
    {
      name: 'categoryUid',
      label: t('inventory.category'),
      type: 'select',
      required: true,
      options: categories
        .filter((item) => !kind || item.kind === kind)
        .map((item) => ({ value: item.uid, label: categoryName(item) })),
    },
  ];
}

export function detailFields(locations: readonly Choice[], retired: boolean): FieldSpec[] {
  return [
    text('manufacturer', t('inventory.manufacturer')),
    text('model', t('inventory.model')),
    text('serial', t('inventory.serial')),
    text('assetTag', t('inventory.assetTag')),
    // A retired item is brought back with Restore, which checks what can be reclaimed.
    ...(retired
      ? []
      : [
          {
            name: 'lifecycle',
            label: t('inventory.lifecycle'),
            type: 'select' as const,
            options: ASSET_LIFECYCLES.filter((value) => value !== 'retired').map((value) => ({
              value,
              label: lifecycleName(value),
            })),
          },
        ]),
    {
      name: 'locationUid',
      label: t('inventory.location'),
      type: 'select',
      options: [{ value: '', label: t('inventory.none') }, ...locations],
    },
    text('locationNote', t('inventory.locationNote')),
    text('supplier', t('inventory.supplier')),
    { name: 'purchaseDate', label: t('inventory.purchaseDate'), type: 'date' },
    {
      name: 'amount',
      label: t('inventory.amount'),
      inputMode: 'decimal',
      hint: t('inventory.amountHint'),
    },
    {
      name: 'currency',
      label: t('inventory.currency'),
      type: 'select',
      options: [{ value: '', label: t('inventory.none') }, ...currencyOptions()],
    },
    { name: 'warrantyUntil', label: t('inventory.warrantyUntil'), type: 'date' },
    { name: 'notes', label: t('inventory.notes'), type: 'textarea', maxLength: 4000 },
  ];
}

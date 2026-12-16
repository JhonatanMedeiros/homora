import type { Asset, AssetInput, InventoryCategory } from '@homora/contracts';
import type { SpecValue } from '@homora/shared';
import type { FieldValues } from '../records/index';

const TEXT = [
  'name',
  'categoryUid',
  'manufacturer',
  'model',
  'serial',
  'assetTag',
  'supplier',
  'purchaseDate',
  'amount',
  'currency',
  'warrantyUntil',
  'notes',
  'locationUid',
  'locationNote',
  'lifecycle',
] as const;

export type AssetDraft = { values: FieldValues; specs: SpecValue[] };

export function draftOf(asset: Asset | null, categoryUid = ''): AssetDraft {
  const values: FieldValues = Object.fromEntries(TEXT.map((name) => [name, '']));
  values.categoryUid = asset?.category.uid ?? categoryUid;
  values.lifecycle = asset?.lifecycle ?? 'active';
  if (asset) {
    for (const name of TEXT) {
      if (name === 'categoryUid' || name === 'locationUid') continue;
      values[name] = asset[name] ?? '';
    }
  }
  return { values, specs: asset?.specs ?? [] };
}

/** Empty optional values are unknown, which the API writes as null; "0" stays zero. */
export function inputOf({ values, specs }: AssetDraft): AssetInput {
  const text = (name: (typeof TEXT)[number]) => (values[name] ?? '').trim();
  const optional = (name: (typeof TEXT)[number]) => text(name) || null;
  return {
    name: text('name'),
    categoryUid: text('categoryUid'),
    manufacturer: text('manufacturer'),
    model: text('model'),
    serial: text('serial'),
    assetTag: text('assetTag'),
    supplier: text('supplier'),
    purchaseDate: optional('purchaseDate'),
    amount: text('amount').replace(',', '.') || null,
    currency: optional('currency'),
    warrantyUntil: optional('warrantyUntil'),
    notes: values.notes ?? '',
    locationUid: optional('locationUid'),
    locationNote: text('locationNote'),
    lifecycle: (text('lifecycle') || 'active') as AssetInput['lifecycle'],
    specs: specs.filter((spec) => spec.value.trim() !== ''),
  };
}

/**
 * The category's fields first, filled with what the record holds, then everything else it holds.
 * A value the new category does not name is kept, never dropped.
 */
export function specRows(specs: readonly SpecValue[], category: InventoryCategory | undefined) {
  const held = new Map(specs.map((spec) => [spec.key, spec]));
  const template = (category?.fields ?? []).map((field) => ({
    spec: held.get(field.key) ?? { ...field, value: '' },
    inTemplate: true,
  }));
  const named = new Set((category?.fields ?? []).map((field) => field.key));
  return [
    ...template,
    ...specs.filter((spec) => !named.has(spec.key)).map((spec) => ({ spec, inTemplate: false })),
  ];
}

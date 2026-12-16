import { useState } from 'react';
import { inventoryAssetRoutes, type Asset, type InventoryCategory } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { draftOf, inputOf, type AssetDraft } from './asset-draft';
import { detailFields, mainFields } from './asset-fields';
import { FormFooter } from '../form-footer';
import { RecordFields } from '../records/index';
import { SpecFields } from './spec-fields';
import { useInventoryAction } from '../use-inventory';

export function AssetForm({
  asset,
  categories,
  locations,
  onSaved,
  onCancel,
}: {
  asset: Asset | null;
  categories: readonly InventoryCategory[];
  locations: readonly { value: string; label: string }[];
  onSaved: (asset: Asset) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<AssetDraft>(() => draftOf(asset, categories[0]?.uid));
  // The version the form was opened with: a change made meanwhile is a conflict, not overwritten.
  const [version] = useState(asset?.version);
  const save = useInventoryAction(
    async (current: AssetDraft) => {
      const body = inputOf(current);
      return asset
        ? api.request(inventoryAssetRoutes.update, {
            params: { uid: asset.uid },
            body: { ...body, version: version! },
          })
        : api.request(inventoryAssetRoutes.create, { body });
    },
    { success: t('inventory.saved'), onSuccess: onSaved },
  );
  const change = (name: string, value: string) =>
    setDraft((now) => ({ ...now, values: { ...now.values, [name]: value } }));
  const category = categories.find((item) => item.uid === draft.values.categoryUid);
  const missing = !draft.values.name?.trim() || !draft.values.categoryUid;
  const needsCurrency = Boolean(draft.values.amount?.trim()) && !draft.values.currency;
  const [tried, setTried] = useState(false);
  return (
    <form
      aria-label={asset ? t('inventory.edit') : t('inventory.add')}
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (!needsCurrency) save.mutate(draft);
      }}
    >
      <RecordFields
        fields={mainFields(categories, asset?.kind)}
        values={draft.values}
        onChange={change}
      />
      <SpecFields
        specs={draft.specs}
        category={category}
        onChange={(specs) => setDraft((now) => ({ ...now, specs }))}
      />
      <RecordFields
        fields={detailFields(locations, asset?.lifecycle === 'retired')}
        values={draft.values}
        onChange={change}
      />
      <FormFooter
        error={tried && needsCurrency ? new Error(t('inventory.amountNeedsCurrency')) : save.error}
        pending={save.isPending}
        disabled={missing}
        label={t('inventory.save')}
        onCancel={onCancel}
      />
    </form>
  );
}

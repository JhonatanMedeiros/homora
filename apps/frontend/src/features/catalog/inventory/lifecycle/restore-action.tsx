import { inventoryLifecycle, type Asset, type RestorePreview } from '@homora/contracts';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { localToday } from '../labels';
import { RecordFields, type FieldSpec, type FieldValues } from '../records/index';
import { Loaded } from '../section';
import { useInventoryAction } from '../use-inventory';

/** One checkbox per thing that can be taken back; what was reassigned is only reported. */
function choices(preview: RestorePreview) {
  const items = [
    ...(preview.rack ? [{ name: 'rack', free: preview.rack.free, label: preview.rack.name }] : []),
    ...(preview.host ? [{ name: 'host', free: preview.host.free, label: preview.host.name }] : []),
    ...preview.addresses.map((address) => ({
      name: `address:${address.uid}`,
      free: address.free,
      label: address.address,
    })),
  ];
  return {
    fields: items
      .filter((item) => item.free)
      .map((item): FieldSpec => ({
        name: item.name,
        label: t('inventory.restore.reclaim', { name: item.label }),
        type: 'checkbox',
      })),
    taken: items.filter((item) => !item.free).map((item) => item.label),
  };
}

export function RestoreAction({ asset }: { asset: Asset }) {
  const [values, setValues] = useState<FieldValues>({});
  const preview = useApiQuery(
    inventoryLifecycle.restorePreview,
    { params: { uid: asset.uid } },
    { enabled: false },
  );
  const restore = useInventoryAction(
    () =>
      api.request(inventoryLifecycle.restore, {
        params: { uid: asset.uid },
        body: {
          version: asset.version,
          on: localToday(),
          rack: values.rack === 'true',
          host: values.host === 'true',
          addresses: Object.keys(values)
            .filter((name) => name.startsWith('address:') && values[name] === 'true')
            .map((name) => name.slice('address:'.length)),
        },
      }),
    { success: t('inventory.restore.done') },
  );
  return (
    <ConfirmDialog
      trigger={t('inventory.restore.action')}
      title={t('inventory.restore.action')}
      description={t('inventory.restore.hint')}
      confirm={t('inventory.restore.action')}
      disabled={!preview.data}
      action={{
        ...restore,
        mutate: (done) => restore.mutate(null, { onSuccess: done }),
        reset: () => {
          restore.reset();
          setValues({});
          void preview.refetch();
        },
      }}
    >
      <Loaded query={preview}>
        {(data) => {
          const { fields, taken } = choices(data);
          return (
            <>
              <RecordFields
                fields={fields}
                values={values}
                onChange={(name, value) => setValues((now) => ({ ...now, [name]: value }))}
              />
              {taken.length > 0 ? (
                <p className="text-sm">
                  {t('inventory.restore.taken', { names: taken.join(', ') })}
                </p>
              ) : null}
            </>
          );
        }}
      </Loaded>
    </ConfirmDialog>
  );
}

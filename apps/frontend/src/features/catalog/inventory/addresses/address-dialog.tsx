import {
  inventoryAddressRoutes,
  inventoryNetworkRoutes,
  type InventoryAddress,
} from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { FormDialog } from '../form-dialog';
import type { FieldValues } from '../records/index';
import { useChoices } from '../use-choices';

type Props = {
  /** Editing this entry; otherwise a new one. */
  entry?: InventoryAddress;
  subnetUid?: string;
  assetUid?: string;
};

const bodyOf = (values: FieldValues) => ({
  subnetUid: values.subnet!,
  address: values.address!.trim(),
  status: values.status as 'reserved' | 'assigned',
  assetUid: values.asset || null,
  label: values.label ?? '',
  note: values.note ?? '',
});

export function AddressDialog({ entry, subnetUid, assetUid }: Props) {
  const networks = useApiQuery(inventoryNetworkRoutes.list).data?.networks ?? [];
  const equipment = useChoices().filter((item) => item.kind === 'equipment');
  const label = entry
    ? t('inventory.ipam.editAddress', { address: entry.address })
    : t('inventory.ipam.addAddress');
  return (
    <FormDialog
      trigger={entry ? t('inventory.edit') : label}
      triggerLabel={label}
      title={label}
      success={t('inventory.saved')}
      fields={[
        {
          name: 'subnet',
          label: t('inventory.ipam.subnet'),
          type: 'select',
          required: true,
          options: networks.flatMap((network) =>
            network.subnets.map((subnet) => ({
              value: subnet.uid,
              label: `${network.name} · ${subnet.name} (${subnet.cidr})`,
            })),
          ),
        },
        { name: 'address', label: t('inventory.ipam.address'), required: true, maxLength: 45 },
        {
          name: 'status',
          label: t('inventory.ipam.status'),
          type: 'select',
          options: [
            { value: 'reserved', label: t('inventory.ipam.reserved') },
            { value: 'assigned', label: t('inventory.ipam.assigned') },
          ],
        },
        {
          name: 'asset',
          label: t('inventory.racks.item'),
          type: 'select',
          options: [
            { value: '', label: t('inventory.none') },
            ...equipment.map((item) => ({ value: item.uid, label: item.name })),
          ],
        },
        { name: 'label', label: t('inventory.ipam.label'), maxLength: 120 },
        { name: 'note', label: t('inventory.notes'), type: 'textarea', maxLength: 4000 },
      ]}
      initial={{
        subnet: entry?.subnet.uid ?? subnetUid ?? '',
        address: entry?.address ?? '',
        status: entry?.status ?? (assetUid ? 'assigned' : 'reserved'),
        asset: entry?.asset?.uid ?? assetUid ?? '',
        label: entry?.label ?? '',
        note: entry?.note ?? '',
      }}
      submit={(values) =>
        entry
          ? api.request(inventoryAddressRoutes.update, {
              params: { uid: entry.uid },
              body: { ...bodyOf(values), version: entry.version },
            })
          : api.request(inventoryAddressRoutes.create, { body: bodyOf(values) })
      }
    />
  );
}

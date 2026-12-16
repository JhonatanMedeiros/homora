import type { InventoryNetwork, InventorySubnet, InventoryVlan } from '@homora/contracts';
import { t } from '@/i18n/index';
import type { FieldSpec, FieldValues } from '../records/index';

const name = (): FieldSpec => ({
  name: 'name',
  label: t('inventory.name'),
  required: true,
  maxLength: 120,
});
const note = (): FieldSpec => ({
  name: 'note',
  label: t('inventory.notes'),
  type: 'textarea',
  maxLength: 4000,
});

export const networkFields = () => [name(), note()];
export const networkBody = (values: FieldValues) => ({
  name: values.name!.trim(),
  note: values.note ?? '',
});
export const networkValues = (network?: InventoryNetwork) => ({
  name: network?.name ?? '',
  note: network?.note ?? '',
});

export const vlanFields = (): FieldSpec[] => [
  { name: 'tag', label: t('inventory.ipam.vlanTag'), required: true, inputMode: 'numeric' },
  name(),
  note(),
];
export function vlanBody(values: FieldValues) {
  const tag = Number(values.tag);
  if (!Number.isInteger(tag) || tag < 1 || tag > 4094)
    throw new Error(t('inventory.ipam.vlanRange'));
  return { tag, name: values.name!.trim(), note: values.note ?? '' };
}
export const vlanValues = (vlan?: InventoryVlan) => ({
  tag: vlan ? String(vlan.tag) : '',
  name: vlan?.name ?? '',
  note: vlan?.note ?? '',
});

export const subnetFields = (network: InventoryNetwork): FieldSpec[] => [
  name(),
  {
    name: 'cidr',
    label: t('inventory.ipam.cidr'),
    hint: t('inventory.ipam.cidrHint'),
    required: true,
    maxLength: 49,
  },
  { name: 'gateway', label: t('inventory.ipam.gateway'), maxLength: 45 },
  {
    name: 'vlan',
    label: t('inventory.ipam.vlan'),
    type: 'select',
    options: [
      { value: '', label: t('inventory.none') },
      ...network.vlans.map((vlan) => ({ value: vlan.uid, label: `${vlan.tag} · ${vlan.name}` })),
    ],
  },
  note(),
];
export const subnetBody = (values: FieldValues) => ({
  name: values.name!.trim(),
  cidr: values.cidr!.trim(),
  gateway: values.gateway?.trim() || null,
  vlanUid: values.vlan || null,
  note: values.note ?? '',
});
export const subnetValues = (subnet?: InventorySubnet) => ({
  name: subnet?.name ?? '',
  cidr: subnet?.cidr ?? '',
  gateway: subnet?.gateway ?? '',
  vlan: subnet?.vlanUid ?? '',
  note: subnet?.note ?? '',
});

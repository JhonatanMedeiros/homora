import { inventoryNetworkRoutes, type InventoryNetwork } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { PlanForm, PlanRemove } from './network-actions';
import {
  networkBody,
  networkFields,
  networkValues,
  subnetBody,
  subnetFields,
  subnetValues,
  vlanBody,
  vlanFields,
  vlanValues,
} from './network-forms';
import { Section } from '../section';
import { SubnetRow } from './subnet-row';
import { VlanList } from './vlan-list';

function NetworkTools({ network }: { network: InventoryNetwork }) {
  const params = { uid: network.uid };
  return (
    <>
      <PlanForm
        trigger={t('inventory.ipam.addSubnet')}
        label={t('inventory.ipam.addSubnetTo', { name: network.name })}
        fields={subnetFields(network)}
        initial={subnetValues()}
        submit={(values) =>
          api.request(inventoryNetworkRoutes.createSubnet, { params, body: subnetBody(values) })
        }
      />
      <PlanForm
        trigger={t('inventory.ipam.addVlan')}
        label={t('inventory.ipam.addVlanTo', { name: network.name })}
        fields={vlanFields()}
        initial={vlanValues()}
        submit={async (values) =>
          api.request(inventoryNetworkRoutes.createVlan, { params, body: vlanBody(values) })
        }
      />
      <PlanForm
        trigger={t('inventory.edit')}
        label={t('inventory.editNamed', { name: network.name })}
        fields={networkFields()}
        initial={networkValues(network)}
        submit={(values) =>
          api.request(inventoryNetworkRoutes.update, {
            params,
            body: { ...networkBody(values), version: network.version },
          })
        }
      />
      <PlanRemove
        name={network.name}
        hint={t('inventory.ipam.removeNetworkHint')}
        disabled={network.subnets.length > 0}
        run={() => api.request(inventoryNetworkRoutes.remove, { params })}
      />
    </>
  );
}

export function NetworkSection({ network }: { network: InventoryNetwork }) {
  return (
    <Section title={network.name} actions={<NetworkTools network={network} />}>
      {network.note ? <p className="text-sm break-words">{network.note}</p> : null}
      {network.subnets.length === 0 ? <EmptyNote>{t('inventory.ipam.noSubnet')}</EmptyNote> : null}
      <ul aria-label={t('inventory.ipam.subnets')} className="flex flex-col divide-y">
        {network.subnets.map((subnet) => (
          <SubnetRow key={subnet.uid} network={network} subnet={subnet} />
        ))}
      </ul>
      <VlanList network={network} />
    </Section>
  );
}

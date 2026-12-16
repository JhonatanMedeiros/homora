import { inventoryNetworkRoutes, type InventoryNetwork } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { PlanForm, PlanRemove } from './network-actions';
import { vlanBody, vlanFields, vlanValues } from './network-forms';

export function VlanList({ network }: { network: InventoryNetwork }) {
  if (network.vlans.length === 0) return null;
  return (
    <ul aria-label={t('inventory.ipam.vlans')} className="flex flex-col divide-y">
      {network.vlans.map((vlan) => {
        const name = `VLAN ${vlan.tag} · ${vlan.name}`;
        return (
          <li key={vlan.uid} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="min-w-0 break-words">{name}</span>
            <div className="flex gap-2">
              <PlanForm
                trigger={t('inventory.edit')}
                label={t('inventory.editNamed', { name })}
                fields={vlanFields()}
                initial={vlanValues(vlan)}
                submit={async (values) =>
                  api.request(inventoryNetworkRoutes.updateVlan, {
                    params: { uid: vlan.uid },
                    body: { ...vlanBody(values), version: vlan.version },
                  })
                }
              />
              <PlanRemove
                name={name}
                hint={t('inventory.ipam.removeVlanHint')}
                run={() =>
                  api.request(inventoryNetworkRoutes.removeVlan, { params: { uid: vlan.uid } })
                }
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

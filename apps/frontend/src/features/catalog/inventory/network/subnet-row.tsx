import { Link } from 'react-router';
import {
  inventoryNetworkRoutes,
  type InventoryNetwork,
  type InventorySubnet,
} from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { PlanForm, PlanRemove } from './network-actions';
import { subnetBody, subnetFields, subnetValues } from './network-forms';
import { subnetPath } from '../paths';
import { SubnetMeta } from './subnet-meta';
import { TOUCH_LINK } from '../link-class';

export function SubnetRow({
  network,
  subnet,
}: {
  network: InventoryNetwork;
  subnet: InventorySubnet;
}) {
  const vlan = network.vlans.find((item) => item.uid === subnet.vlanUid);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          className={`w-fit font-medium underline-offset-4 hover:underline ${TOUCH_LINK}`}
          to={subnetPath(subnet.uid)}
        >
          {subnet.name}
        </Link>
        <SubnetMeta subnet={subnet} vlanTag={vlan?.tag} />
        {subnet.alsoIn.length > 0 ? (
          <span className="block text-sm break-words text-muted-foreground">
            {t('inventory.ipam.alsoIn', { names: subnet.alsoIn.join(', ') })}
          </span>
        ) : null}
      </div>
      <div className="flex gap-2">
        <PlanForm
          trigger={t('inventory.edit')}
          label={t('inventory.editNamed', { name: subnet.name })}
          fields={subnetFields(network)}
          initial={subnetValues(subnet)}
          submit={(values) =>
            api.request(inventoryNetworkRoutes.updateSubnet, {
              params: { uid: subnet.uid },
              body: { ...subnetBody(values), version: subnet.version },
            })
          }
        />
        <PlanRemove
          name={subnet.name}
          hint={t('inventory.ipam.removeSubnetHint')}
          disabled={subnet.recorded > 0}
          run={() =>
            api.request(inventoryNetworkRoutes.removeSubnet, { params: { uid: subnet.uid } })
          }
        />
      </div>
    </li>
  );
}

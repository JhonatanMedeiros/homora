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
import { subnetUsage } from './subnet-usage';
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
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0">
        <Link
          className={`font-medium underline-offset-4 hover:underline ${TOUCH_LINK}`}
          to={subnetPath(subnet.uid)}
        >
          {subnet.name}
        </Link>
        <span className="block text-sm break-words text-muted-foreground">
          {[subnet.cidr, vlan ? `VLAN ${vlan.tag}` : '', subnetUsage(subnet)]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {subnet.alsoIn.length > 0 ? (
          <span className="block text-sm break-words">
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

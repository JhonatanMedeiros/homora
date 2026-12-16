import { inventoryNetworkRoutes } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AddressDialog } from '../addresses/index';
import { BackLink } from '../back-link';
import { networkPath } from '../paths';
import { Loaded } from '../section';
import { SubnetAllocations } from './subnet-allocations';
import { subnetUsage } from './subnet-usage';

export function SubnetScreen({ uid }: { uid: string }) {
  const query = useApiQuery(inventoryNetworkRoutes.subnet, { params: { uid } });
  return (
    <>
      <BackLink to={networkPath} />
      <Loaded query={query}>
        {(detail) => {
          const { network, subnet } = detail;
          return (
            <>
              <PageHeader
                title={`${network.name} · ${subnet.name}`}
                description={[
                  subnet.cidr,
                  subnet.gateway ? t('inventory.ipam.gatewayIs', { address: subnet.gateway }) : '',
                  subnetUsage(subnet),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                actions={<AddressDialog subnetUid={subnet.uid} />}
              />
              <SubnetAllocations {...detail} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

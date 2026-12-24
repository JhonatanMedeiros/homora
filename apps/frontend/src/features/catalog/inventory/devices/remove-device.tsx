import { useNavigate } from 'react-router';
import { networkDeviceRoutes, type NetworkDeviceDetail } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { queryClient } from '@/lib/server-state';
import { t } from '@/i18n';
import { ConfirmDialog } from '../confirm-dialog';
import { useInventoryAction } from '../use-inventory';
import { devicesPath } from './device-paths';

export function RemoveDevice({ device }: { device: NetworkDeviceDetail }) {
  const navigate = useNavigate();
  // On the mutation itself: reading the lists again can unmount this button before it returns.
  const remove = useInventoryAction(
    () => api.request(networkDeviceRoutes.remove, { params: { uid: device.uid } }),
    {
      onSuccess: () => {
        queryClient.removeQueries({
          predicate: (query) => JSON.stringify(query.queryKey).includes(device.uid),
        });
        void navigate(devicesPath, { replace: true });
      },
    },
  );
  return (
    <ConfirmDialog
      destructive
      trigger={t('netdev.remove')}
      title={t('netdev.removeTitle')}
      description={t(device.standalone ? 'netdev.removeStandalone' : 'netdev.removeAdopted')}
      confirm={t('netdev.remove')}
      action={{ ...remove, mutate: (done) => remove.mutate(undefined, { onSuccess: done }) }}
    />
  );
}

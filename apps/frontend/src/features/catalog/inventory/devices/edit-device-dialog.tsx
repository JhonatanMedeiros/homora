import { networkDeviceRoutes } from '@homora/contracts';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { DeviceForm } from './device-form';

/**
 * The edit form opened from somewhere that only knows which device, such as a context menu. Mount
 * it while it is open: it reads what is stored before showing the form.
 */
export function EditDeviceDialog({
  uid,
  onClose,
  onCloseAutoFocus,
}: {
  uid: string;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const query = useApiQuery(networkDeviceRoutes.get, { params: { uid } });
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      onCloseAutoFocus={onCloseAutoFocus}
      title={t('netdev.edit')}
    >
      <Loaded query={query} failure={t('netdev.editUnread')}>
        {(device) => <DeviceForm device={device} onDone={onClose} />}
      </Loaded>
    </ResponsiveDialog>
  );
}

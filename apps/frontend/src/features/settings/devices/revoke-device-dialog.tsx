import type { Device } from '@homora/shared';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { t } from '@/i18n/index';

export function RevokeDeviceDialog({
  device,
  onCancel,
  onConfirm,
}: {
  device: Device | null;
  onCancel: () => void;
  onConfirm: (device: Device) => void;
}) {
  return (
    <AlertDialog open={device !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('devices.revokeTitle', { name: device?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>{t('devices.revokeHint')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('devices.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => device && onConfirm(device)}>
            {t('devices.revoke')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

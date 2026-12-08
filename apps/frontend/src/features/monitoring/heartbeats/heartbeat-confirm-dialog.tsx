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
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import type { useHeartbeatsController } from './use-heartbeats-controller';

type Controller = ReturnType<typeof useHeartbeatsController>;
export function HeartbeatConfirmDialog({ controller }: { controller: Controller }) {
  return (
    <AlertDialog
      open={controller.confirm !== null}
      onOpenChange={(open) => !open && !controller.busy && controller.setConfirm(null)}
    >
      <AlertDialogContent onCloseAutoFocus={controller.focus.restore}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {controller.confirm &&
              t(
                `heartbeat.${controller.confirm.kind === 'remove' ? 'delete' : controller.confirm.kind}Title`,
                {
                  name: controller.confirm.heartbeat.name,
                },
              )}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {controller.confirm &&
              t(
                `heartbeat.${controller.confirm.kind === 'remove' ? 'delete' : controller.confirm.kind}Hint`,
              )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={controller.busy}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            disabled={controller.busy}
            onClick={(event) => {
              event.preventDefault();
              void controller.perform();
            }}
          >
            {controller.busy && <Spinner data-icon="inline-start" />}
            {controller.confirm &&
              t(
                controller.confirm.kind === 'remove'
                  ? 'common.remove'
                  : controller.confirm.kind === 'rotate'
                    ? 'heartbeat.rotate'
                    : 'heartbeat.resolve',
              )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

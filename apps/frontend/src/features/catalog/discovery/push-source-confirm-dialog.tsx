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
import { t } from '@/i18n';
import type { usePushSources } from './use-push-sources';

type State = ReturnType<typeof usePushSources>;

const confirmText = {
  revoke: ['push.confirmRevoke', 'push.revokeBody'],
  rotate: ['push.confirmRotate', 'push.rotateBody'],
  remove: ['push.confirmRemove', 'push.removeBody'],
} as const;

/** Asks before revoking, rotating or removing a push source. */
export function PushSourceConfirmDialog({
  confirm,
  setConfirm,
  change,
}: Pick<State, 'confirm' | 'setConfirm' | 'change'>) {
  return (
    <AlertDialog
      open={confirm !== null}
      onOpenChange={(open) => {
        if (!open) setConfirm(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {confirm && t(confirmText[confirm.action][0])} · {confirm?.source.name}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {confirm && t(confirmText[confirm.action][1])}
            {confirm?.action === 'remove' && (confirm.source.agentMonitors ?? 0) > 0
              ? ` ${t('push.removeMonitors', { count: confirm.source.agentMonitors ?? 0 })}`
              : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('push.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (confirm) void change(confirm.source, confirm.action);
            }}
          >
            {confirm && t(confirmText[confirm.action][0])}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

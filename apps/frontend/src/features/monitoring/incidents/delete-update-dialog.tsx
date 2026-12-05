import { toast } from 'sonner';
import type { IncidentUpdate } from '@homora/shared';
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
import { deleteUpdate } from './incident-updates-model';

/** Asks before deleting an update; the report and the resolution of a reported incident stay. */
export function DeleteUpdateDialog({
  serviceId,
  update,
  onClose,
  onDeleted,
}: {
  serviceId: number;
  update: IncidentUpdate | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  async function remove(target: IncidentUpdate) {
    try {
      await deleteUpdate(serviceId, target.incidentId, target.id);
      toast.success(t('incident.updates.deleted'));
      onDeleted();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : t('incident.updates.addError'));
    } finally {
      onClose();
    }
  }
  return (
    <AlertDialog open={update !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('incident.updates.delete')}</AlertDialogTitle>
          <AlertDialogDescription>{t('incident.updates.deleteConfirm')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => update && void remove(update)}>
            {t('incident.updates.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

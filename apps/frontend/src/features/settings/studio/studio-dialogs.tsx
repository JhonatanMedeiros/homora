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
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import type { Studio } from './use-studio';

/** Asked before leaving a draft behind. */
export function DiscardDialog({
  open,
  onOpenChange,
  onDiscard,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDiscard: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('studio.discardTitle')}</AlertDialogTitle>
          <AlertDialogDescription>{t('studio.discardText')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('studio.keepEditing')}</AlertDialogCancel>
          <AlertDialogAction onClick={onDiscard}>{t('studio.discardConfirm')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Someone else saved first: the person chooses between their draft and the newer look. */
export function ConflictNotice({ studio }: { studio: Studio }) {
  return (
    <div role="alert" className="flex flex-col gap-2 border-b p-3 text-sm">
      <p className="font-medium text-destructive">{t('studio.conflictTitle')}</p>
      <p>{t('studio.conflictText')}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          onClick={() => void studio.keepDraft()}
        >
          {t('studio.conflictKeep')}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="pointer-coarse:h-11"
          onClick={() => void studio.reload()}
        >
          {t('studio.conflictReload')}
        </Button>
      </div>
    </div>
  );
}

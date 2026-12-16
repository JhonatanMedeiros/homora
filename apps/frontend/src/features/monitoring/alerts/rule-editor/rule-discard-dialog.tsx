import { LoaderCircle } from 'lucide-react';
import { Button } from '@homora/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { t } from '@/i18n/index';
import type { useRuleEditor } from './use-rule-editor';

export function RuleDiscardDialog({
  editor,
  restoreFocus,
}: {
  editor: ReturnType<typeof useRuleEditor>;
  restoreFocus: (event: Event) => void;
}) {
  return (
    <AlertDialog
      open={editor.confirmDiscard !== null}
      onOpenChange={(open) => {
        if (!open && !editor.save.isPending) editor.setConfirmDiscard(null);
      }}
    >
      <AlertDialogContent onCloseAutoFocus={restoreFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('alertRules.confirmDiscardTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('alertRules.confirmDiscardDescription')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {editor.save.isError && <p role="alert">{t(editor.errorKey)}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={editor.save.isPending}>
            {t('alertRules.cancel')}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            disabled={editor.save.isPending}
            onClick={() => {
              if (editor.confirmDiscard) editor.save.mutate(editor.confirmDiscard);
            }}
          >
            {editor.save.isPending && (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            )}
            {t('alertRules.save')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

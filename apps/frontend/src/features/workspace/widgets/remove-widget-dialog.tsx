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
import { widgetName } from './page-widget-model';
import type { PageWidget } from './use-page-widget-data';

/** Asks before a widget is removed from its page. */
export function RemoveWidgetDialog({
  widget,
  onCancel,
  onConfirm,
}: {
  widget: PageWidget | null;
  onCancel: () => void;
  onConfirm: (widget: PageWidget) => void;
}) {
  return (
    <AlertDialog
      open={widget !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('pageWidgets.removeConfirm')}</AlertDialogTitle>
          <AlertDialogDescription>
            {widget && widgetName(widget)}. {t('pageWidgets.removeNote')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('pages.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (widget) onConfirm(widget);
              onCancel();
            }}
          >
            {t('common.remove')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

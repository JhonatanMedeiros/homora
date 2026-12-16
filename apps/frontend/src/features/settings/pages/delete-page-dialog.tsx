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
import { FormSelect, FormSelectOption } from '@/components/form-select';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { t } from '@/i18n/index';

/** Asks before a page goes, and where its groups and widgets should move to. */
export function DeletePageDialog({
  deleting,
  pages,
  moveTo,
  onMoveTo,
  onCancel,
  onConfirm,
}: {
  deleting: PageRow | null;
  pages: PageRow[];
  moveTo: string;
  onMoveTo: (id: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('pages.deleteTitle', { name: deleting?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {deleting && (deleting.groups > 0 || (deleting.widgets ?? 0) > 0)
              ? t('pageWidgets.deleteMove')
              : t('pages.deleteEmpty')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {deleting && (deleting.groups > 0 || (deleting.widgets ?? 0) > 0) && (
          <FormSelect
            aria-label={t('pages.moveTo')}
            value={moveTo}
            onChange={(event) => onMoveTo(event.target.value)}
          >
            {pages
              .filter((page) => page.id !== deleting.id)
              .map((page) => (
                <FormSelectOption key={page.id} value={String(page.id)}>
                  {page.name}
                </FormSelectOption>
              ))}
          </FormSelect>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t('pages.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => onConfirm()}>
            {t('pages.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

import type { FormEvent } from 'react';
import { PAGE_NAME_MAX } from '@homora/shared';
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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@homora/ui/dialog';
import { Input } from '@homora/ui/input';
import { FormError } from '@/components/form-error';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import type { PageRow } from './use-pages';

/** Asks for the new name of the selected page. */
export function RenamePageDialog({
  open,
  draft,
  error,
  onDraft,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  draft: string;
  error: string;
  onDraft: (name: string) => void;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{t('pages.rename')}</DialogTitle>
          </DialogHeader>
          <Input
            aria-label={t('pages.name')}
            maxLength={PAGE_NAME_MAX}
            value={draft}
            autoFocus
            onChange={(event) => onDraft(event.target.value)}
          />
          <FormError>{error}</FormError>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('pages.cancel')}
            </Button>
            <Button type="submit" disabled={!draft.trim()}>
              {t('pages.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Asks before the selected page goes; where its groups and widgets move to, when it holds any. */
export function DeletePageConfirm({
  open,
  page,
  pages,
  holdsContent,
  moveTo,
  onMoveTo,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  page: PageRow;
  pages: PageRow[];
  holdsContent: boolean;
  moveTo: string;
  onMoveTo: (id: string) => void;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('pages.deleteTitle', { name: page.name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {holdsContent ? t('pageWidgets.deleteMove') : t('pages.deleteEmpty')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {holdsContent && (
          <FormSelect
            aria-label={t('pages.moveTo')}
            value={moveTo}
            onChange={(event) => onMoveTo(event.target.value)}
          >
            {pages
              .filter((item) => item.id !== page.id)
              .map((item) => (
                <FormSelectOption key={item.id} value={String(item.id)}>
                  {item.name}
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

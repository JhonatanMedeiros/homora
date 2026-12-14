import { useState } from 'react';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Label } from '@homora/ui/label';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { OWN } from '../studio/studio-session';
import type { CatalogEntry } from './catalog-entries';

type Props = {
  entry: CatalogEntry;
  inUse: boolean;
  /** What can take its place. */
  others: CatalogEntry[];
  error: string;
  /** `null` is the installation's own look. */
  onDelete: (replacement: string | null) => void;
  onClose: () => void;
};

/** Says where a theme is used and, when it is, asks what takes its place. */
export function ThemeDeleteDialog({ entry, inUse, others, error, onDelete, onClose }: Props) {
  const [replacement, setReplacement] = useState<string>(OWN);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t('themes.deleteTitle', { name: entry.name })}</DialogTitle>
          <DialogDescription>
            {t(inUse ? 'themes.deleteUsed' : 'themes.deleteUnused')}
          </DialogDescription>
        </DialogHeader>
        {inUse && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="theme-replacement">{t('themes.replacement')}</Label>
            <FormSelect
              id="theme-replacement"
              value={replacement}
              onChange={(event) => setReplacement(event.target.value)}
            >
              {others.map((other) => (
                <FormSelectOption key={other.id} value={other.id}>
                  {other.name}
                </FormSelectOption>
              ))}
            </FormSelect>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onClose}>
            {t('themes.cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="pointer-coarse:h-11"
            onClick={() => onDelete(!inUse || replacement === OWN ? null : replacement)}
          >
            {t('themes.deleteConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

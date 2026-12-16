import { useState } from 'react';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { FileField } from '@homora/ui/file-field';
import { appearanceOf, contrastProblems, parseThemeName, type ThemeImport } from '@homora/shared';
import { t } from '@/i18n';
import { lookupIn } from '../studio/studio-session';
import { ThemeImportPreview } from './theme-import-preview';
import { ThemeNameField } from './theme-name-field';
import { useThemeImport } from './use-theme-import';

type Props = {
  taken: (name: string) => boolean;
  error: string;
  /** Adds an independent copy to the catalog. */
  onImport: (read: ThemeImport, name: string) => void;
  onClose: () => void;
};

export function ThemeImportDialog({ taken, error, onImport, onClose }: Props) {
  const { file, read, error: fileError, choose, clear } = useThemeImport();
  const [edited, setEdited] = useState<string | null>(null);
  const suggested = read
    ? read.nameTaken
      ? t('themes.copyOf', { name: read.name }).slice(0, 40)
      : read.name
    : '';
  const value = edited ?? suggested;
  const name = parseThemeName(value);
  const appearance = read && appearanceOf(read.settings, lookupIn(read.assets));
  const problems = appearance ? contrastProblems(appearance) : [];
  const nameProblem = name ? (taken(name) ? t('themes.nameTaken') : '') : t('themes.nameInvalid');
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('themes.importTitle')}</DialogTitle>
          <DialogDescription>{t('themes.importText')}</DialogDescription>
        </DialogHeader>
        <FileField
          id="theme-file"
          accept=".json,application/json"
          value={file}
          chooseLabel={t('themes.chooseFile')}
          removeLabel={(label) => t('themes.removeFile', { name: label })}
          onSelect={(chosen) => {
            setEdited(null);
            void choose(chosen);
          }}
          onClear={clear}
        />
        {read && appearance && (
          <>
            <ThemeImportPreview read={read} appearance={appearance} problems={problems} />
            {read.nameTaken && <p className="text-sm">{t('themes.importCollision')}</p>}
            <ThemeNameField
              id="import-name"
              value={value}
              problem={nameProblem}
              onChange={setEdited}
            />
          </>
        )}
        {(fileError || error) && (
          <p role="alert" className="text-sm text-destructive">
            {fileError || error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onClose}>
            {t('themes.cancel')}
          </Button>
          <Button
            type="button"
            className="pointer-coarse:h-11"
            disabled={!read || !name || Boolean(nameProblem) || problems.length > 0}
            onClick={() => read && name && onImport(read, name)}
          >
            {t('themes.importConfirm')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState, type ChangeEvent } from 'react';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Input } from '@homora/ui/input';
import {
  FILE_MAX,
  parseFile,
  unbound,
  type FileError,
  type TvFile,
} from '@/features/workspace/tv/profiles/index';
import { useTvCatalog } from '@/features/workspace/tv/data/index';
import type { TvStoreAccess } from '@/features/workspace/tv/use-tv-store';
import { t } from '@/i18n/index';
import { applyImport } from './apply-import';
import { ImportPreview, type ImportChoices } from './import-preview';

type Read = { file: TvFile; choices: ImportChoices } | { error: FileError } | null;

const NOTHING_CHOSEN: ImportChoices = { references: {}, profiles: {}, keepDetails: false };

/** Reads a profile file, shows what it would do, and writes only on confirmation. */
export function ImportDialog({ access, onClose }: { access: TvStoreAccess; onClose: () => void }) {
  const catalog = useTvCatalog();
  const [read, setRead] = useState<Read>(null);
  const installationId = access.installationId!;
  const missing =
    read && 'file' in read && catalog ? unbound(read.file, installationId, catalog) : [];

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    if (!picked || !catalog) return;
    if (picked.size > FILE_MAX) return setRead({ error: 'too-large' });
    const parsed = parseFile(await picked.text());
    if ('error' in parsed) return setRead(parsed);
    // A single namesake is suggested; the person still sees it and confirms.
    const references = Object.fromEntries(
      unbound(parsed.file, installationId, catalog).map((item) => [item.key, item.suggestion]),
    );
    setRead({ file: parsed.file, choices: { ...NOTHING_CHOSEN, references } });
  };
  const confirm = () => {
    if (!read || !('file' in read) || !catalog) return;
    access.update((store) =>
      applyImport(store, read.file, read.choices, { installationId, catalog }),
    );
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('tvSetup.import.title')}</DialogTitle>
          <DialogDescription>{t('tvSetup.import.hint')}</DialogDescription>
        </DialogHeader>
        <Input
          type="file"
          accept="application/json,.json"
          aria-label={t('tvSetup.import.file')}
          disabled={!catalog}
          onChange={(event) => void choose(event)}
        />
        {read && 'error' in read && (
          <p role="alert" className="text-sm text-destructive">
            {t(`tvSetup.import.error.${read.error}`)}
          </p>
        )}
        {read && 'file' in read && catalog && (
          <>
            <ImportPreview
              file={read.file}
              catalog={catalog}
              unbound={missing}
              taken={new Set(access.store.profiles.map((profile) => profile.name))}
              choices={read.choices}
              onChange={(choices) => setRead({ file: read.file, choices })}
            />
            <Button type="button" className="self-end" onClick={confirm}>
              {t('tvSetup.import.confirm')}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

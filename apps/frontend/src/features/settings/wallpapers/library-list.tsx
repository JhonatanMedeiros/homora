import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { LIBRARY_MAX, WALLPAPER_LABEL_MAX, type LibraryEntry } from '@homora/shared';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { wallpaperUrl } from '../appearance-tokens';
import { IconAction } from './icon-action';
import { entryName } from './names';
import { UploadButton } from './upload-button';
import { moved } from './wallpaper-draft';

export function LibraryList({
  library,
  usage,
  uploading,
  onUpload,
  onChange,
}: {
  library: LibraryEntry[];
  /** Where each picture is shown, in words; empty when nowhere. */
  usage: (id: string) => string[];
  uploading: boolean;
  onUpload: (file: File) => void;
  onChange: (library: LibraryEntry[]) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {library.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('wallpapers.libraryEmpty')}</p>
      )}
      <ul aria-label={t('wallpapers.library')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {library.map((entry, index) => {
          const name = entryName(library, entry.id);
          const uses = usage(entry.id);
          return (
            <li key={entry.id} className="flex flex-col gap-2 rounded-lg border p-2">
              <img
                src={wallpaperUrl(entry.id)}
                alt={name}
                className="aspect-video w-full rounded-md object-cover"
                loading="lazy"
              />
              <Input
                aria-label={t('wallpapers.label', { number: index + 1 })}
                placeholder={t('wallpapers.unnamed', { number: index + 1 })}
                maxLength={WALLPAPER_LABEL_MAX}
                value={entry.label}
                onChange={(event) =>
                  onChange(
                    library.map((current) =>
                      current.id === entry.id ? { ...current, label: event.target.value } : current,
                    ),
                  )
                }
              />
              <p className="text-xs text-muted-foreground">
                {uses.length > 0
                  ? t('wallpapers.usedBy', { places: uses.join(', ') })
                  : t('wallpapers.unused')}
              </p>
              <div className="flex justify-end gap-1">
                <IconAction
                  label={t('wallpapers.moveUp', { name })}
                  disabled={index === 0}
                  onClick={() => onChange(moved(library, index, -1))}
                >
                  <ArrowUp />
                </IconAction>
                <IconAction
                  label={t('wallpapers.moveDown', { name })}
                  disabled={index === library.length - 1}
                  onClick={() => onChange(moved(library, index, 1))}
                >
                  <ArrowDown />
                </IconAction>
                <IconAction
                  label={t('wallpapers.delete', { name })}
                  disabled={uses.length > 0}
                  onClick={() => onChange(library.filter((current) => current.id !== entry.id))}
                >
                  <Trash2 />
                </IconAction>
              </div>
            </li>
          );
        })}
      </ul>
      <UploadButton
        disabled={library.length >= LIBRARY_MAX}
        uploading={uploading}
        onUpload={onUpload}
      />
    </div>
  );
}

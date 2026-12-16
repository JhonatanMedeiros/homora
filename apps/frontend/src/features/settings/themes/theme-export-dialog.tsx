import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { formatFileSize } from '@homora/ui/file-field';
import { Label } from '@homora/ui/label';
import type { ThemeFile } from '@homora/shared';
import { t } from '@/i18n';
import type { CatalogEntry } from './catalog-entries';
import { useThemeFile } from './use-theme-file';

/** The text of the file, with the picture's base64 summarized: it is bytes, not something to read. */
const preview = (file: ThemeFile) =>
  JSON.stringify(
    file,
    (key, value: unknown) =>
      key === 'data' && typeof value === 'string'
        ? t('themes.dataOmitted', { size: formatFileSize(Math.floor((value.length * 3) / 4)) })
        : value,
    2,
  );

function download(file: ThemeFile) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  const slug = file.name.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '-');
  link.download = `${slug || 'theme'}.homora-theme.json`;
  link.click();
  URL.revokeObjectURL(url);
}

type Props = { entry: CatalogEntry; hasCss: boolean; onClose: () => void };

export function ThemeExportDialog({ entry, hasCss, onClose }: Props) {
  const picture = entry.settings.wallpaper?.asset;
  const [wallpaper, setWallpaper] = useState(Boolean(picture));
  const [css, setCss] = useState(false);
  const { file, error } = useThemeFile({ id: entry.id, name: entry.name, wallpaper, css });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('themes.exportTitle', { name: entry.name })}</DialogTitle>
          <DialogDescription>{t('themes.exportText')}</DialogDescription>
        </DialogHeader>
        {picture && (
          <Label className="min-h-11 gap-2">
            <Checkbox
              checked={wallpaper}
              onCheckedChange={(value) => setWallpaper(value === true)}
            />
            {t('themes.includeWallpaper')}
          </Label>
        )}
        <div className="flex flex-col gap-1">
          <Label className="min-h-11 gap-2">
            <Checkbox checked={css} onCheckedChange={(value) => setCss(value === true)} />
            {t('themes.includeCss')}
          </Label>
          <p className="text-sm text-muted-foreground">
            {t(hasCss ? 'themes.includeCss.theme' : 'themes.includeCss.installation')}
          </p>
        </div>
        <h3 className="text-sm font-medium">{t('themes.contents')}</h3>
        {picture && wallpaper && (
          <img
            src={`/api/appearance/background/${picture}.webp`}
            alt=""
            className="max-h-32 w-auto self-start rounded-md border"
          />
        )}
        <pre
          tabIndex={0}
          aria-label={t('themes.contents')}
          className="max-h-64 overflow-auto rounded-md border p-2 font-mono text-xs break-all whitespace-pre-wrap"
        >
          {file ? preview(file) : ''}
        </pre>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onClose}>
            {t('themes.close')}
          </Button>
          <Button
            type="button"
            className="pointer-coarse:h-11"
            disabled={!file}
            onClick={() => file && download(file)}
          >
            {t('themes.download')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

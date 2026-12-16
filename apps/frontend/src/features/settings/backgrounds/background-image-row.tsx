import { Input } from '@homora/ui/input';
import { useRef, useState } from 'react';
import type { Appearance } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { SettingRow } from '@/components/setting-row';
import { t } from '@/i18n/index';

const formatBytes = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Where the background image is chosen, dropped or removed, and what it was reduced to. */
export function BackgroundImageRow({
  phone,
  saved,
  busy,
  imageBusy,
  onSend,
  onRemoveImage,
}: {
  phone: boolean;
  saved: Appearance;
  busy: boolean;
  imageBusy: boolean;
  onSend: (file: File) => void;
  onRemoveImage: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <SettingRow label={t('appearance.image')} description={t('appearance.imageHint')}>
      {phone ? (
        <p className="max-w-[40ch] text-sm text-muted-foreground">{t('appearance.imagePhone')}</p>
      ) : (
        <div
          data-testid="image-dropzone"
          data-dragging={dragging || undefined}
          className="flex w-full flex-col items-start gap-2 rounded-lg border border-dashed p-3 data-[dragging=true]:border-primary sm:w-80"
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file && !busy) onSend(file);
          }}
        >
          <p className="text-sm text-muted-foreground">{t('appearance.imageDrop')}</p>
          <Input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label={t('appearance.imageChoose')}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onSend(file);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="pointer-coarse:h-11"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              {imageBusy && <Spinner data-icon="inline-start" />}
              {t(saved.image ? 'appearance.imageReplace' : 'appearance.imageChoose')}
            </Button>
            {saved.image && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="pointer-coarse:h-11"
                disabled={busy}
                onClick={onRemoveImage}
              >
                {t('appearance.imageRemove')}
              </Button>
            )}
          </div>
          <p aria-live="polite" className="text-sm">
            {imageBusy
              ? t('appearance.imageWorking')
              : saved.image
                ? t('appearance.imageSizes', {
                    before: formatBytes(saved.image.originalBytes),
                    after: formatBytes(saved.image.bytes),
                    width: saved.image.width,
                    height: saved.image.height,
                  })
                : t('appearance.imageNone')}
          </p>
        </div>
      )}
    </SettingRow>
  );
}

import { Input } from '@homora/ui/input';
import { useRef } from 'react';
import {
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  IMAGE_POSITIONS,
  type ImagePosition,
  type LibraryEntry,
  type WallpaperChoice,
} from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Slider } from '@homora/ui/slider';
import { Spinner } from '@homora/ui/spinner';
import { SettingRow } from '@/components/setting-row';
import { LibraryPicker } from '../wallpapers/library-picker';
import { t, type MessageKey } from '@/i18n';
import { Segmented } from '../segmented';

/** The picture of a theme. An upload is kept aside until the draft is saved. */
export function StudioWallpaperControls({
  wallpaper,
  uploading,
  library,
  onChoose,
  onUpload,
  onChange,
}: {
  wallpaper: WallpaperChoice | null;
  uploading: boolean;
  library: readonly LibraryEntry[];
  onChoose: (asset: string) => void;
  onUpload: (file: File) => void;
  onChange: (wallpaper: WallpaperChoice | null, tag?: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <SettingRow label={t('studio.wallpaper')} description={t('studio.wallpaperHint')}>
        <div className="flex flex-wrap items-center gap-3">
          {wallpaper ? (
            <img
              src={`/api/appearance/background/${wallpaper.asset}.webp`}
              alt={t('appearance.imageAlt')}
              className="h-14 w-24 rounded-md border object-cover"
            />
          ) : (
            <span className="text-sm text-muted-foreground">{t('studio.wallpaperNone')}</span>
          )}
          <Input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label={t('studio.wallpaperChoose')}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onUpload(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="pointer-coarse:h-11"
            disabled={uploading}
            onClick={() => input.current?.click()}
          >
            {uploading && <Spinner data-icon="inline-start" />}
            {t(wallpaper ? 'studio.wallpaperReplace' : 'studio.wallpaperChoose')}
          </Button>
          {wallpaper && (
            <Button
              type="button"
              variant="outline"
              className="pointer-coarse:h-11"
              onClick={() => onChange(null)}
            >
              {t('studio.wallpaperRemove')}
            </Button>
          )}
        </div>
      </SettingRow>
      {library.length > 0 && (
        <LibraryPicker library={library} value={wallpaper?.asset ?? ''} onChoose={onChoose} />
      )}
      {wallpaper && (
        <>
          <SettingRow label={t('appearance.imageDim')} description={t('appearance.imageDimHint')}>
            <div className="flex w-full items-center gap-3 sm:w-56">
              <Slider
                aria-label={t('appearance.imageDim')}
                min={0}
                max={IMAGE_DIM_MAX}
                step={IMAGE_DIM_STEP}
                value={[wallpaper.dim]}
                onValueChange={([dim]) => {
                  if (dim !== undefined) onChange({ ...wallpaper, dim }, 'dim');
                }}
              />
              <span className="w-12 text-right font-mono text-sm">
                {t('appearance.imageDimValue', { value: wallpaper.dim })}
              </span>
            </div>
          </SettingRow>
          <SettingRow label={t('appearance.imagePosition')}>
            <Segmented<ImagePosition>
              label={t('appearance.imagePosition')}
              value={wallpaper.position}
              onChange={(position) => onChange({ ...wallpaper, position })}
              options={IMAGE_POSITIONS.map((position) => ({
                value: position,
                label: t(`appearance.imagePosition.${position}` as MessageKey),
              }))}
            />
          </SettingRow>
        </>
      )}
    </>
  );
}

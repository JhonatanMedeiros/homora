import type { BackgroundImage, ImagePosition } from '@homora/shared';
import { IMAGE_DIM_MAX, IMAGE_DIM_STEP, IMAGE_POSITIONS } from '@homora/shared';
import { Slider } from '@homora/ui/slider';
import { SettingRow } from '@/components/setting-row';
import { t, type MessageKey } from '@/i18n/index';
import { Segmented } from '../segmented';

/** How much the image is dimmed and where it sits; only once there is an image. */
export function BackgroundImageControls({
  image,
  phone,
  onChange,
}: {
  image: BackgroundImage;
  phone: boolean;
  onChange: (change: Partial<BackgroundImage>) => void;
}) {
  return (
    <>
      <SettingRow label={t('appearance.imageDim')} description={t('appearance.imageDimHint')}>
        <div className="flex w-full items-center gap-3 sm:w-64">
          <Slider
            aria-label={t('appearance.imageDim')}
            min={0}
            max={IMAGE_DIM_MAX}
            step={IMAGE_DIM_STEP}
            disabled={phone}
            value={[image.dim]}
            onValueChange={([dim]) => {
              if (dim !== undefined) onChange({ dim });
            }}
          />
          <span className="w-12 text-right font-mono text-sm">
            {t('appearance.imageDimValue', { value: image.dim })}
          </span>
        </div>
      </SettingRow>
      <SettingRow label={t('appearance.imagePosition')}>
        <Segmented<ImagePosition>
          label={t('appearance.imagePosition')}
          value={image.position}
          onChange={(position) => onChange({ position })}
          options={IMAGE_POSITIONS.map((position) => ({
            value: position,
            label: t(`appearance.imagePosition.${position}` as MessageKey),
          }))}
        />
      </SettingRow>
    </>
  );
}

import { Label } from '@homora/ui/label';
import {
  CARD_OPACITY_MAX,
  CARD_OPACITY_MIN,
  CARD_OPACITY_STEP,
  type Appearance,
} from '@homora/shared';
import { Switch } from '@homora/ui/switch';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import { t } from '@/i18n/index';

const OPACITIES = Array.from(
  { length: (CARD_OPACITY_MAX - CARD_OPACITY_MIN) / CARD_OPACITY_STEP + 1 },
  (_, index) => CARD_OPACITY_MIN + index * CARD_OPACITY_STEP,
);

/** How see-through the cards are, and whether what is behind them is blurred. */
export function CardAppearanceRows({
  draft,
  onChange,
}: {
  draft: Pick<Appearance, 'cardOpacity' | 'blur'>;
  onChange: (change: Partial<Appearance>) => void;
}) {
  return (
    <>
      <SettingRow
        htmlFor="appearance-opacity"
        label={t('appearance.cardOpacity')}
        description={t('appearance.cardOpacityHint')}
      >
        <FormSelect
          id="appearance-opacity"
          aria-label={t('appearance.cardOpacity')}
          className="sm:w-32"
          value={draft.cardOpacity}
          onChange={(event) => onChange({ cardOpacity: Number(event.target.value) })}
        >
          {OPACITIES.map((value) => (
            <FormSelectOption key={value} value={value}>
              {t('appearance.cardOpacityOption', { value })}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
      <SettingRow
        htmlFor="appearance-blur"
        label={t('appearance.blur')}
        description={t('appearance.blurHint')}
      >
        {/* The label makes the whole 44 px box toggle on touch screens. */}
        <Label className="flex items-center justify-end pointer-coarse:size-11">
          <Switch
            id="appearance-blur"
            checked={draft.blur}
            onCheckedChange={(blur) => onChange({ blur })}
          />
        </Label>
      </SettingRow>
    </>
  );
}

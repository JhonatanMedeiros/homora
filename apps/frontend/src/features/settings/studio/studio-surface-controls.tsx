import {
  BLUR_STRENGTHS,
  BORDER_STRENGTHS,
  CORNER_RADII,
  SPACINGS,
  SURFACE_TONES,
  type ThemeSettings,
} from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import { t, type MessageKey } from '@/i18n';

const CHOICES = {
  surface: SURFACE_TONES,
  border: BORDER_STRENGTHS,
  radius: CORNER_RADII,
  spacing: SPACINGS,
  blurStrength: BLUR_STRENGTHS,
} as const;

export type ChoiceField = keyof typeof CHOICES;

const HINTS: Partial<Record<ChoiceField, MessageKey>> = {
  radius: 'studio.radiusHint',
  spacing: 'studio.spacingHint',
};

/** One row per bounded choice; a select stays usable on a narrow screen with many options. */
export function StudioChoiceRows({
  draft,
  fields,
  onChange,
}: {
  draft: ThemeSettings;
  fields: ChoiceField[];
  onChange: (patch: Partial<ThemeSettings>) => void;
}) {
  return fields.map((field) => {
    const label = t(`studio.${field}` as MessageKey);
    const hint = HINTS[field];
    return (
      <SettingRow
        key={field}
        htmlFor={`studio-${field}`}
        label={label}
        description={hint && t(hint)}
      >
        <FormSelect
          id={`studio-${field}`}
          aria-label={label}
          className="sm:w-44"
          value={draft[field] ?? 'default'}
          onChange={(event) => onChange({ [field]: event.target.value })}
        >
          {CHOICES[field].map((value) => (
            <FormSelectOption key={value} value={value}>
              {t(`studio.${field}.${value}` as MessageKey)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
    );
  });
}

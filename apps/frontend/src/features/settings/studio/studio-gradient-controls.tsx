import { Label } from '@homora/ui/label';
import { Input } from '@homora/ui/input';
import type { CustomBackground, ThemeName } from '@homora/shared';
import { SettingRow } from '@/components/setting-row';
import { t, type MessageKey } from '@/i18n';

/** The two colors of the page gradient in each theme. */
export function StudioGradientControls({
  value,
  onChange,
}: {
  value: CustomBackground;
  /** `tag` groups a drag over one swatch into a single undo step. */
  onChange: (value: CustomBackground, tag: string) => void;
}) {
  const set = (theme: ThemeName, index: 0 | 1, color: string) => {
    const stops: [string, string] = [...value[theme]];
    stops[index] = color;
    onChange({ ...value, [theme]: stops }, `gradient-${theme}-${index}`);
  };
  return (['light', 'dark'] as const).map((theme) => (
    <SettingRow key={theme} label={t(`studio.gradient.${theme}` as MessageKey)}>
      <div className="flex gap-4">
        {(['from', 'to'] as const).map((end, index) => (
          <Label key={end} className="flex items-center gap-2 text-sm">
            <span>{t(`studio.gradient.${end}` as MessageKey)}</span>
            <Input
              type="color"
              className="h-11 w-14 cursor-pointer rounded-md border bg-transparent p-1"
              aria-label={`${t(`studio.gradient.${theme}` as MessageKey)}: ${t(`studio.gradient.${end}` as MessageKey)}`}
              value={value[theme][index]}
              onChange={(event) => set(theme, index as 0 | 1, event.target.value)}
            />
          </Label>
        ))}
      </div>
    </SettingRow>
  ));
}

import { Label } from '@homora/ui/label';
import { THEME_MODES, minutesOf, type ThemeMode } from '@/lib/theme-mode';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import { useTheme } from '@/hooks/use-theme';
import { t, type MessageKey } from '@/i18n/index';

/** Light or dark in this browser: fixed, following the system, or at chosen times. */
export function ThemeModeSettings() {
  const { mode, schedule, setMode, setSchedule } = useTheme();
  const change = (theme: 'light' | 'dark', time: string) => {
    const next = { ...schedule, [theme]: time };
    // A half-typed or repeated time is kept out until it describes two periods.
    if (minutesOf(time) !== null && next.light !== next.dark) setSchedule(next);
  };
  return (
    <>
      <SettingRow
        htmlFor="theme-mode"
        label={t('settings.ui.theme')}
        description={t(`theme.hint.${mode}` as MessageKey)}
      >
        <FormSelect
          id="theme-mode"
          aria-label={t('settings.ui.theme')}
          className="sm:w-44"
          value={mode}
          onChange={(event) => setMode(event.target.value as ThemeMode)}
        >
          {THEME_MODES.map((value) => (
            <FormSelectOption key={value} value={value}>
              {t(`theme.mode.${value}` as MessageKey)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
      {mode === 'schedule' && (
        <SettingRow label={t('theme.times')} description={t('theme.timesHint')}>
          <div className="flex flex-wrap gap-3">
            {(['light', 'dark'] as const).map((theme) => (
              <Label key={theme} className="flex flex-col gap-1 text-sm">
                <span>{t(`theme.startsAt.${theme}` as MessageKey)}</span>
                <Input
                  // The stored time is the source; an incomplete entry is not saved.
                  key={schedule[theme]}
                  type="time"
                  className="w-32 pointer-coarse:h-11"
                  defaultValue={schedule[theme]}
                  onChange={(event) => change(theme, event.target.value)}
                />
              </Label>
            ))}
          </div>
        </SettingRow>
      )}
    </>
  );
}

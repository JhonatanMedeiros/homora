import { THEME_MODES, type ThemeMode } from '@/lib/theme-mode';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import { TimeSelect } from '@/components/time-select';
import { useScheduledTheme, useTheme } from '@/hooks/use-theme';
import { formatBrowserTime, t, type MessageKey } from '@/i18n/index';

/** Light or dark in this browser: fixed, following the system, or at chosen times. */
export function ThemeModeSettings() {
  const { theme: activeTheme, mode, schedule, setMode, setSchedule } = useTheme();
  const { overrideUntil } = useScheduledTheme();
  const change = (theme: 'light' | 'dark', time: string) => {
    const next = { ...schedule, [theme]: time };
    // A repeated time is kept out until it describes two periods.
    if (next.light !== next.dark) setSchedule(next);
  };
  return (
    <>
      <SettingRow
        htmlFor="theme-mode"
        label={t('settings.ui.theme')}
        description={
          <>
            {t(`theme.hint.${mode}` as MessageKey)}
            {overrideUntil !== null && (
              <span className="mt-1 block font-medium text-foreground">
                {t(`theme.shortcut.${activeTheme}Active`, {
                  time: formatBrowserTime(overrideUntil),
                })}
              </span>
            )}
          </>
        }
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
            {(['light', 'dark'] as const).map((theme) => {
              const label = t(`theme.startsAt.${theme}` as MessageKey);
              return (
                <div key={theme} className="flex flex-col gap-1 text-sm font-medium">
                  <span aria-hidden="true">{label}</span>
                  <TimeSelect
                    label={label}
                    value={schedule[theme]}
                    onChange={(time) => change(theme, time)}
                  />
                </div>
              );
            })}
          </div>
        </SettingRow>
      )}
    </>
  );
}

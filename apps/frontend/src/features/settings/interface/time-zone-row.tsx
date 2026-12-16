import { browserTimeZone, listTimeZones } from '@homora/widgets/clock';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import type { useClockPreferences } from '@/hooks/use-clock-preferences';
import { t } from '@/i18n/index';

const timeZones = listTimeZones();

/** The zone the top bar clock shows; the browser's own by default. */
export function TimeZoneRow({ clock }: { clock: ReturnType<typeof useClockPreferences> }) {
  return (
    <SettingRow
      htmlFor="top-bar-zone"
      label={t('settings.ui.timeZone')}
      description={t('settings.ui.timeZoneHint')}
    >
      <FormSelect
        id="top-bar-zone"
        aria-label={t('settings.ui.timeZone')}
        className="sm:w-64"
        value={clock.timeZone}
        onChange={(event) => clock.setTimeZone(event.target.value)}
      >
        <FormSelectOption value="">
          {t('settings.ui.timeZoneBrowser', { zone: browserTimeZone() })}
        </FormSelectOption>
        {timeZones.map((zone) => (
          <FormSelectOption key={zone} value={zone}>
            {zone.replaceAll('_', ' ')}
          </FormSelectOption>
        ))}
      </FormSelect>
    </SettingRow>
  );
}

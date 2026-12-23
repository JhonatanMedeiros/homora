import { listTimeZones } from '@homora/widgets/clock';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import type { useClockPreferences } from '@/hooks/use-clock-preferences';
import { dates, t } from '@/i18n/index';

const timeZones = listTimeZones();

/** The zone the top bar clock shows, when it differs from the one for every date. */
export function TimeZoneRow({ clock }: { clock: ReturnType<typeof useClockPreferences> }) {
  return (
    <SettingRow
      htmlFor="top-bar-zone"
      label={t('settings.ui.clockTimeZone')}
      description={t('settings.ui.clockTimeZoneHint')}
    >
      <FormSelect
        id="top-bar-zone"
        aria-label={t('settings.ui.clockTimeZone')}
        className="sm:w-64"
        value={clock.timeZone}
        onChange={(event) => clock.setTimeZone(event.target.value)}
      >
        <FormSelectOption value="">
          {t('settings.ui.timeZoneGeneral', { zone: dates().zone() })}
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

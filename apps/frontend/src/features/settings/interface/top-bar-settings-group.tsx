import { Switch } from '@homora/ui/switch';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { useClockPreferences } from '@/hooks/use-clock-preferences';
import { useTopBar } from '@/hooks/use-top-bar';
import { t } from '@/i18n/index';
import { Segmented } from '../segmented';
import { TimeZoneRow } from './time-zone-row';
import { TopBarPreview } from './top-bar-preview';
import { TopBarSourceRow } from './top-bar-source-row';

/** The clock strip above every page, and where its weather comes from. */
export function TopBarSettingsGroup() {
  const [topBar, setTopBar] = useTopBar();
  const clock = useClockPreferences();
  return (
    <SettingsGroup
      id="ui-top-bar"
      title={t('settings.ui.topBarSection')}
      hint={t('settings.ui.browserShort')}
    >
      <SettingRow
        htmlFor="top-bar"
        label={t('settings.topBar')}
        description={t('settings.topBarHint')}
      >
        <Switch id="top-bar" checked={topBar} onCheckedChange={setTopBar} />
      </SettingRow>
      {topBar && (
        <>
          <SettingRow
            htmlFor="top-bar-date"
            label={t('settings.ui.date')}
            description={t('settings.ui.dateHint')}
          >
            <Switch id="top-bar-date" checked={clock.date} onCheckedChange={clock.setDate} />
          </SettingRow>
          <SettingRow
            htmlFor="top-bar-seconds"
            label={t('settings.ui.seconds')}
            description={t('settings.ui.secondsHint')}
          >
            <Switch
              id="top-bar-seconds"
              checked={clock.seconds}
              onCheckedChange={clock.setSeconds}
            />
          </SettingRow>
          <SettingRow label={t('settings.ui.hours')} description={t('settings.ui.hoursHint')}>
            <Segmented
              label={t('settings.ui.hours')}
              value={clock.hourFormat}
              onChange={clock.setHourFormat}
              options={[
                { value: 'auto', label: t('settings.ui.hoursAuto') },
                { value: '12h', label: t('settings.ui.hours12') },
                { value: '24h', label: t('settings.ui.hours24') },
              ]}
            />
          </SettingRow>
          <TimeZoneRow clock={clock} />
          <TopBarSourceRow />
        </>
      )}
      <TopBarPreview enabled={topBar} clock={clock} />
    </SettingsGroup>
  );
}

import { DATE_ORDERS, HOUR_FORMATS, type DatePreferences } from '@homora/utils';
import { listTimeZones } from '@homora/widgets/clock';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow, SettingsGroup } from '@/components/setting-row';
import { useNow } from '@/hooks/use-now';
import { dates, t, type MessageKey } from '@/i18n/index';
import {
  readDatePreferences,
  setDatePreference,
  useDatePreferencesKey,
} from '@/lib/date-preferences';

const timeZones = listTimeZones();

const ORDER_LABELS = { dmy: '31/12/2026', mdy: '12/31/2026', ymd: '2026-12-31' } as const;
const HOUR_LABELS: Record<DatePreferences['hourFormat'], MessageKey> = {
  auto: 'settings.ui.hoursAuto',
  '12h': 'settings.ui.hours12',
  '24h': 'settings.ui.hours24',
};

function change<K extends keyof DatePreferences>(id: string, name: K, value: DatePreferences[K]) {
  setDatePreference(name, value);
  // The app remounts to redraw every date; keyboard users stay on the field they changed.
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

/** How every date and time is written in this browser. */
export function DateTimeSettingsGroup() {
  useDatePreferencesKey();
  const preferences = readDatePreferences();
  const now = useNow(60_000);
  const format = dates();
  return (
    <SettingsGroup
      id="ui-date-time"
      title={t('settings.ui.dateTime')}
      hint={t('settings.ui.browserShort')}
    >
      <SettingRow
        htmlFor="ui-date-order"
        label={t('settings.ui.dateOrder')}
        description={t('settings.ui.dateOrderHint')}
      >
        <FormSelect
          id="ui-date-order"
          aria-label={t('settings.ui.dateOrder')}
          className="sm:w-56"
          value={preferences.dateOrder}
          onChange={(event) => {
            const next = DATE_ORDERS.find((item) => item === event.target.value);
            if (next) change('ui-date-order', 'dateOrder', next);
          }}
        >
          {DATE_ORDERS.map((order) => (
            <FormSelectOption key={order} value={order}>
              {order === 'auto' ? t('settings.ui.dateOrderAuto') : ORDER_LABELS[order]}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
      <SettingRow
        htmlFor="ui-hour-format"
        label={t('settings.ui.hours')}
        description={t('settings.ui.hoursHint')}
      >
        <FormSelect
          id="ui-hour-format"
          aria-label={t('settings.ui.hours')}
          className="sm:w-56"
          value={preferences.hourFormat}
          onChange={(event) => {
            const next = HOUR_FORMATS.find((item) => item === event.target.value);
            if (next) change('ui-hour-format', 'hourFormat', next);
          }}
        >
          {HOUR_FORMATS.map((hours) => (
            <FormSelectOption key={hours} value={hours}>
              {t(HOUR_LABELS[hours])}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
      <SettingRow
        htmlFor="ui-time-zone"
        label={t('settings.ui.timeZone')}
        description={t('settings.ui.dateTimeZoneHint')}
      >
        <FormSelect
          id="ui-time-zone"
          aria-label={t('settings.ui.timeZone')}
          className="sm:w-64"
          value={preferences.timeZone}
          onChange={(event) => change('ui-time-zone', 'timeZone', event.target.value)}
        >
          <FormSelectOption value="">
            {t('settings.ui.timeZoneBrowser', {
              zone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
            })}
          </FormSelectOption>
          {timeZones.map((zone) => (
            <FormSelectOption key={zone} value={zone}>
              {zone.replaceAll('_', ' ')}
            </FormSelectOption>
          ))}
        </FormSelect>
      </SettingRow>
      <SettingRow label={t('settings.ui.datePreview')}>
        <output className="font-mono text-sm tabular-nums">
          {format.format(now, { dateStyle: 'short', timeStyle: 'short' })}
          {' · '}
          {format.format(now, { dateStyle: 'medium' })}
          {' · '}
          {format.zone()}
        </output>
      </SettingRow>
    </SettingsGroup>
  );
}

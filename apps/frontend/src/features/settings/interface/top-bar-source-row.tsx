import { useState } from 'react';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SettingRow } from '@/components/setting-row';
import { t } from '@/i18n/index';
import { useTelemetryConnections } from '../use-telemetry-connections';

/** Which connection feeds the top bar's weather and sensors, when there is a choice. */
export function TopBarSourceRow() {
  const connections = useTelemetryConnections();
  const [source, setSource] = useState(() => {
    try {
      return localStorage.getItem('homora-top-bar-connection') ?? '';
    } catch {
      return '';
    }
  });
  if (connections.length === 0 && !source) return null;
  return (
    <SettingRow
      htmlFor="top-bar-source"
      label={t('settings.topBarSource')}
      description={t('settings.ui.topBarSourceHint')}
    >
      <FormSelect
        id="top-bar-source"
        aria-label={t('settings.topBarSource')}
        className="sm:w-64"
        value={source}
        onChange={(event) => {
          setSource(event.target.value);
          try {
            localStorage.setItem('homora-top-bar-connection', event.target.value);
          } catch {
            /* Preference is unavailable without browser storage. */
          }
        }}
      >
        <FormSelectOption value="">{t('settings.topBarAutomatic')}</FormSelectOption>
        {source && !connections.some((connection) => String(connection.id) === source) && (
          <FormSelectOption value={source}>{t('settings.topBarMissing')}</FormSelectOption>
        )}
        {connections.map((connection) => (
          <FormSelectOption key={connection.id} value={connection.id}>
            {connection.name}
          </FormSelectOption>
        ))}
      </FormSelect>
    </SettingRow>
  );
}

import { useWidgetHost } from '../../../ui/host.js';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { type CountdownConfig } from '../../../countdown.js';
import { listTimeZones } from '../../../time-zone.js';
import { EventDateField } from './event-date-field.js';

export function Editor({
  config,
  onChange,
}: {
  config: CountdownConfig;
  onChange: (config: CountdownConfig) => void;
}) {
  const { t } = useWidgetHost();
  const setConfig = (patch: Partial<CountdownConfig>) => onChange({ ...config, ...patch });
  return (
    <>
      <Field>
        <FieldLabel htmlFor="pw-event">{t('pageWidgets.eventName')}</FieldLabel>
        <Input
          id="pw-event"
          required
          maxLength={60}
          value={config.eventName}
          onChange={(event) => setConfig({ eventName: event.target.value })}
        />
      </Field>
      <EventDateField config={config} setConfig={setConfig} />
      <Field>
        <FieldLabel htmlFor="pw-countdown-zone">{t('settings.ui.timeZone')}</FieldLabel>
        <FormSelect
          id="pw-countdown-zone"
          value={config.timeZone}
          onChange={(event) => setConfig({ timeZone: event.target.value })}
        >
          <FormSelectOption value="">
            {t('settings.ui.timeZoneBrowser', {
              zone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
            })}
          </FormSelectOption>
          {listTimeZones().map((zone) => (
            <FormSelectOption key={zone} value={zone}>
              {zone}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor="pw-past">{t('pageWidgets.pastBehavior')}</FieldLabel>
        <FormSelect
          id="pw-past"
          value={config.pastBehavior}
          onChange={(event) =>
            setConfig({
              pastBehavior: event.target.value as CountdownConfig['pastBehavior'],
            })
          }
        >
          <FormSelectOption value="keep">{t('pageWidgets.keepPast')}</FormSelectOption>
          <FormSelectOption value="hide">{t('pageWidgets.hidePast')}</FormSelectOption>
        </FormSelect>
      </Field>
    </>
  );
}

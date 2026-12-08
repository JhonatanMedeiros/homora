import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { HeartbeatScheduleFields } from './heartbeat-schedule-fields';
import { HeartbeatServiceField } from './heartbeat-service-field';
import type { HeartbeatFormValues } from './use-heartbeat-form-values';

export function HeartbeatFormFields({
  values,
  clearPreview,
}: {
  values: HeartbeatFormValues;
  clearPreview: () => void;
}) {
  return (
    <FieldGroup className="gap-4">
      <Field>
        <FieldLabel htmlFor="heartbeat-name">{t('heartbeat.name')}</FieldLabel>
        <Input
          id="heartbeat-name"
          required
          maxLength={100}
          value={values.name}
          onChange={(event) => values.setName(event.target.value)}
        />
      </Field>
      <HeartbeatServiceField values={values} />
      <HeartbeatScheduleFields
        kind={values.kind}
        interval={values.interval}
        setInterval={values.setInterval}
        anchor={values.anchor}
        setAnchor={values.setAnchor}
        times={values.times}
        setTimes={values.setTimes}
        cron={values.cron}
        setCron={values.setCron}
        timezone={values.timezone}
        setTimezone={values.setTimezone}
        onKindChange={(kind) => {
          values.setKind(kind);
          clearPreview();
        }}
      />
      <HeartbeatSettingsFields values={values} />
    </FieldGroup>
  );
}

function HeartbeatSettingsFields({ values }: { values: HeartbeatFormValues }) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="heartbeat-tolerance">{t('heartbeat.tolerance')}</FieldLabel>
        <Input
          id="heartbeat-tolerance"
          type="number"
          min={0}
          max={43200}
          required
          value={values.tolerance}
          onChange={(event) => values.setTolerance(event.target.value)}
        />
        <FieldDescription>{t('heartbeat.toleranceHint')}</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="heartbeat-runtime">{t('heartbeat.runtime')}</FieldLabel>
        <Input
          id="heartbeat-runtime"
          type="number"
          min={1}
          max={43200}
          value={values.runtime}
          onChange={(event) => values.setRuntime(event.target.value)}
        />
        <FieldDescription>{t('heartbeat.runtimeHint')}</FieldDescription>
      </Field>
      <Field orientation="horizontal">
        <Checkbox
          id="heartbeat-public"
          checked={values.isPublic}
          onCheckedChange={(value) => values.setPublic(value === true)}
        />
        <FieldLabel htmlFor="heartbeat-public">{t('heartbeat.public')}</FieldLabel>
      </Field>
    </>
  );
}

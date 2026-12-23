import type { HeartbeatInput } from '@homora/contracts';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { dates, t } from '@/i18n';

type ScheduleKind = HeartbeatInput['schedule']['kind'];
type Props = {
  kind: ScheduleKind;
  onKindChange: (kind: ScheduleKind) => void;
  interval: string;
  setInterval: (value: string) => void;
  anchor: string;
  setAnchor: (value: string) => void;
  times: string;
  setTimes: (value: string) => void;
  cron: string;
  setCron: (value: string) => void;
  timezone: string;
  setTimezone: (value: string) => void;
};
export function HeartbeatScheduleFields(props: Props) {
  const { kind, onKindChange } = props;
  return (
    <>
      <Field>
        <FieldLabel htmlFor="heartbeat-kind">{t('heartbeat.schedule')}</FieldLabel>
        <FormSelect
          id="heartbeat-kind"
          value={kind}
          onChange={(event) => {
            const next = event.target.value;
            if (next === 'interval' || next === 'times' || next === 'cron') onKindChange(next);
          }}
        >
          <FormSelectOption value="interval">{t('heartbeat.interval')}</FormSelectOption>
          <FormSelectOption value="times">{t('heartbeat.times')}</FormSelectOption>
          <FormSelectOption value="cron">{t('heartbeat.cron')}</FormSelectOption>
        </FormSelect>
      </Field>
      {kind === 'interval' ? <IntervalFields {...props} /> : <CalendarFields {...props} />}
    </>
  );
}

function IntervalFields({ interval, setInterval, anchor, setAnchor }: Props) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="heartbeat-interval">{t('heartbeat.intervalMinutes')}</FieldLabel>
        <Input
          id="heartbeat-interval"
          type="number"
          min={1}
          max={527040}
          required
          value={interval}
          onChange={(event) => setInterval(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="heartbeat-anchor">{t('heartbeat.anchor')}</FieldLabel>
        <Input
          id="heartbeat-anchor"
          type="datetime-local"
          required
          value={anchor}
          onChange={(event) => setAnchor(event.target.value)}
        />
        <FieldDescription>{t('maint.timesIn', { zone: dates().zone() })}</FieldDescription>
      </Field>
    </>
  );
}

function CalendarFields({ kind, times, setTimes, cron, setCron, timezone, setTimezone }: Props) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="heartbeat-calendar">
          {t(kind === 'times' ? 'heartbeat.timesInput' : 'heartbeat.cronInput')}
        </FieldLabel>
        <Input
          id="heartbeat-calendar"
          required
          value={kind === 'times' ? times : cron}
          onChange={(event) =>
            kind === 'times' ? setTimes(event.target.value) : setCron(event.target.value)
          }
        />
        {kind === 'times' && <FieldDescription>{t('heartbeat.timesHint')}</FieldDescription>}
      </Field>
      <Field>
        <FieldLabel htmlFor="heartbeat-timezone">{t('heartbeat.timezone')}</FieldLabel>
        <Input
          id="heartbeat-timezone"
          required
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
        />
        <FieldDescription>{t('heartbeat.timezoneHint')}</FieldDescription>
      </Field>
    </>
  );
}

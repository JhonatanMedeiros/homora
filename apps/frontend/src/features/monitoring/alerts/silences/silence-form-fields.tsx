import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Textarea } from '@homora/ui/textarea';
import { t } from '@/i18n/index';
import { SelectorFields, type SelectorOption } from '../rule-editor/index';
import type { useSilenceForm } from './use-silence-form';

export function SilenceFormFields({
  form,
  monitors,
  groups,
}: {
  form: ReturnType<typeof useSilenceForm>;
  monitors: SelectorOption[];
  groups: SelectorOption[];
}) {
  return (
    <FieldGroup>
      <SelectorFields
        value={form.selector}
        onChange={form.setSelector}
        monitors={monitors}
        groups={groups}
      />
      <Field>
        <FieldLabel htmlFor="silence-reason">{t('alertCenter.silence.reason')}</FieldLabel>
        <Textarea
          id="silence-reason"
          maxLength={500}
          required
          value={form.reason}
          onChange={(event) => form.setReason(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="silence-minutes">{t('alertCenter.silence.minutes')}</FieldLabel>
        <Input
          id="silence-minutes"
          type="number"
          min="1"
          max="43200"
          step="1"
          required
          value={form.minutes}
          onChange={(event) => form.setMinutes(event.target.value)}
        />
        <FieldDescription>{t('alertCenter.silence.durationHint')}</FieldDescription>
      </Field>
    </FieldGroup>
  );
}

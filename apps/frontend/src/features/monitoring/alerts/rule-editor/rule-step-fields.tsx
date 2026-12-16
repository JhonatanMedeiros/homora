import type { NotificationChannel } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t, type MessageKey } from '@/i18n/index';
import { RuleChannelFields } from './rule-channel-fields';
import { nextDraftKey, type DraftStep, type RuleDraft } from './rule-draft';

type Props = {
  draft: RuleDraft;
  channels: NotificationChannel[];
  onChange: (value: RuleDraft) => void;
};
function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step,
}: {
  id: string;
  label: MessageKey;
  value: string;
  onChange: (value: string) => void;
  min: string;
  max?: string;
  step: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t(label)}</FieldLabel>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
function StepKind({
  value,
  index,
  onChange,
}: {
  value: DraftStep;
  index: number;
  onChange: (value: DraftStep) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={`rule-step-kind-${index}`}>{t('alertRules.stepKind')}</FieldLabel>
      <FormSelect
        id={`rule-step-kind-${index}`}
        value={value.kind}
        onChange={(event) => {
          if (event.target.value === 'reminder' || event.target.value === 'escalation')
            onChange({ ...value, kind: event.target.value });
        }}
      >
        <FormSelectOption value="reminder">{t('alertCenter.followUp.reminder')}</FormSelectOption>
        <FormSelectOption value="escalation">
          {t('alertCenter.followUp.escalation')}
        </FormSelectOption>
      </FormSelect>
    </Field>
  );
}
function StepNumbers({
  value,
  index,
  onChange,
}: {
  value: DraftStep;
  index: number;
  onChange: (value: DraftStep) => void;
}) {
  return (
    <>
      <NumberField
        id={`rule-step-delay-${index}`}
        label="alertRules.delay"
        min="1"
        step="any"
        value={value.delay}
        onChange={(delay) => onChange({ ...value, delay })}
      />
      <NumberField
        id={`rule-step-repeats-${index}`}
        label="alertRules.repeats"
        min="0"
        max="10"
        step="1"
        value={value.repeats}
        onChange={(repeats) => onChange({ ...value, repeats })}
      />
      {Number(value.repeats) > 0 && (
        <NumberField
          id={`rule-step-interval-${index}`}
          label="alertRules.interval"
          min="1"
          step="any"
          value={value.interval}
          onChange={(interval) => onChange({ ...value, interval })}
        />
      )}
    </>
  );
}
function StepFields({
  value,
  index,
  channels,
  onChange,
  onRemove,
}: {
  value: DraftStep;
  index: number;
  channels: NotificationChannel[];
  onChange: (value: DraftStep) => void;
  onRemove: () => void;
}) {
  return (
    <FieldSet className="gap-4 rounded-lg border p-4">
      <FieldLegend variant="label">{t('alertRules.step', { number: index + 1 })}</FieldLegend>
      <StepKind value={value} index={index} onChange={onChange} />
      <StepNumbers value={value} index={index} onChange={onChange} />
      <RuleChannelFields
        id={`rule-step-channels-${index}`}
        channels={channels}
        selected={value.channels}
        onChange={(ids) => onChange({ ...value, channels: ids })}
      />
      <div>
        <Button type="button" variant="outline" size="sm" onClick={onRemove}>
          {t('alertRules.removeStep', { number: index + 1 })}
        </Button>
      </div>
    </FieldSet>
  );
}
function StepList({ draft, channels, onChange }: Props) {
  return (
    <>
      {draft.steps.map((step, index) => (
        <StepFields
          key={step.key}
          value={step}
          index={index}
          channels={channels}
          onChange={(value) =>
            onChange({
              ...draft,
              steps: draft.steps.map((item, i) => (i === index ? value : item)),
            })
          }
          onRemove={() => onChange({ ...draft, steps: draft.steps.filter((_, i) => i !== index) })}
        />
      ))}
    </>
  );
}
export function RuleStepFields({ draft, channels, onChange }: Props) {
  return (
    <FieldSet className="gap-4">
      <FieldLegend>{t('alertRules.stepTitle')}</FieldLegend>
      <FieldDescription>{t('alertRules.stepHint')}</FieldDescription>
      {draft.action === 'discard' && (
        <FieldDescription>{t('alertRules.stepDiscard')}</FieldDescription>
      )}
      <StepList draft={draft} channels={channels} onChange={onChange} />
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={draft.steps.length >= 10}
          onClick={() =>
            onChange({
              ...draft,
              steps: [
                ...draft.steps,
                {
                  key: nextDraftKey(),
                  kind: 'reminder',
                  delay: '60',
                  channels: [],
                  repeats: '0',
                  interval: '60',
                  keepInterval: false,
                },
              ],
            })
          }
        >
          {t('alertRules.addStep')}
        </Button>
      </div>
    </FieldSet>
  );
}

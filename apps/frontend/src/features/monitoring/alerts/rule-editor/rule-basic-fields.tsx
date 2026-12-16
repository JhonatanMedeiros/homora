import type { NotificationChannel } from '@homora/contracts';
import { Checkbox } from '@homora/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { RuleChannelFields } from './rule-channel-fields';
import { SelectorFields, type SelectorOption } from './selector-fields';
import type { RuleDraft } from './rule-draft';

type Props = { draft: RuleDraft; onChange: (value: RuleDraft) => void };

function PriorityFields({ draft, onChange }: Props) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="rule-priority">{t('alertRules.priority')}</FieldLabel>
        <Input
          id="rule-priority"
          type="number"
          min="0"
          step="1"
          required
          value={draft.priority}
          onChange={(event) => onChange({ ...draft, priority: event.target.value })}
        />
        <FieldDescription>{t('alertRules.priorityHint')}</FieldDescription>
      </Field>
      <Field orientation="horizontal">
        <FieldLabel className="items-center pointer-coarse:min-h-11" htmlFor="rule-enabled">
          <Checkbox
            id="rule-enabled"
            checked={draft.enabled}
            onCheckedChange={(checked) => onChange({ ...draft, enabled: checked === true })}
          />
          <span>{t('alertRules.enabled')}</span>
        </FieldLabel>
      </Field>
    </>
  );
}

function ActionFields({ draft, onChange, channels }: Props & { channels: NotificationChannel[] }) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="rule-action">{t('alertRules.action')}</FieldLabel>
        <FormSelect
          id="rule-action"
          value={draft.action}
          onChange={(event) => {
            if (event.target.value === 'deliver' || event.target.value === 'discard')
              onChange({ ...draft, action: event.target.value });
          }}
        >
          <FormSelectOption value="deliver">{t('alertRules.deliver')}</FormSelectOption>
          <FormSelectOption value="discard">{t('alertRules.discard')}</FormSelectOption>
        </FormSelect>
      </Field>
      {draft.action === 'deliver' && (
        <RuleChannelFields
          id="rule-delivery-channels"
          channels={channels}
          selected={draft.channels}
          onChange={(ids) => onChange({ ...draft, channels: ids })}
        />
      )}
    </>
  );
}

function GroupingFields({ draft, onChange }: Props) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="rule-grouping">{t('alertRules.grouping')}</FieldLabel>
        <FormSelect
          id="rule-grouping"
          value={draft.grouping}
          onChange={(event) => {
            if (
              event.target.value === 'off' ||
              event.target.value === 'monitor' ||
              event.target.value === 'group'
            )
              onChange({ ...draft, grouping: event.target.value });
          }}
        >
          <FormSelectOption value="off">{t('alertRules.grouping.off')}</FormSelectOption>
          <FormSelectOption value="monitor">{t('alertRules.grouping.monitor')}</FormSelectOption>
          <FormSelectOption value="group">{t('alertRules.grouping.group')}</FormSelectOption>
        </FormSelect>
        <FieldDescription>{t('alertRules.groupHint')}</FieldDescription>
      </Field>
      {draft.grouping !== 'off' && (
        <Field>
          <FieldLabel htmlFor="rule-group-window">{t('alertRules.groupSeconds')}</FieldLabel>
          <Input
            id="rule-group-window"
            type="number"
            min="1"
            max="900"
            step="any"
            value={draft.groupingSeconds}
            onChange={(event) => onChange({ ...draft, groupingSeconds: event.target.value })}
          />
        </Field>
      )}
    </>
  );
}

export function RuleBasicFields({
  draft,
  onChange,
  monitors,
  groups,
  channels,
}: Props & {
  monitors: SelectorOption[];
  groups: SelectorOption[];
  channels: NotificationChannel[];
}) {
  return (
    <FieldGroup>
      <PriorityFields draft={draft} onChange={onChange} />
      <FieldSet>
        <FieldLegend>{t('alertRules.scope')}</FieldLegend>
        <SelectorFields
          value={draft.selector}
          onChange={(selector) => onChange({ ...draft, selector })}
          monitors={monitors}
          groups={groups}
        />
      </FieldSet>
      <ActionFields draft={draft} onChange={onChange} channels={channels} />
      <GroupingFields draft={draft} onChange={onChange} />
    </FieldGroup>
  );
}

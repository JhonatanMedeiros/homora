import { Button } from '@homora/ui/button';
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
import { t, type MessageKey } from '@/i18n/index';
import { RuleWeekRuler } from './rule-week-ruler';
import { nextDraftKey, type DraftWindow, type RuleDraft } from './rule-draft';

type Props = { draft: RuleDraft; onChange: (value: RuleDraft) => void };
function TimeField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: MessageKey;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t(label)}</FieldLabel>
      <Input
        id={id}
        value={value}
        placeholder="09:00"
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
function WindowDay({
  value,
  index,
  onChange,
}: {
  value: DraftWindow;
  index: number;
  onChange: (value: DraftWindow) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={`rule-window-day-${index}`}>{t('alertRules.day')}</FieldLabel>
      <FormSelect
        id={`rule-window-day-${index}`}
        value={value.day}
        onChange={(event) => onChange({ ...value, day: Number(event.target.value) })}
      >
        {([0, 1, 2, 3, 4, 5, 6] as const).map((day) => (
          <FormSelectOption key={day} value={day}>
            {t(`alertRules.day.${day}`)}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}
function WindowFields({
  value,
  index,
  onChange,
  onRemove,
  only,
}: {
  value: DraftWindow;
  index: number;
  onChange: (value: DraftWindow) => void;
  onRemove: () => void;
  only: boolean;
}) {
  return (
    <FieldSet className="gap-3 rounded-lg border p-4">
      <FieldLegend variant="label">
        {t('alertRules.windows')} {index + 1}
      </FieldLegend>
      <FieldGroup>
        <WindowDay value={value} index={index} onChange={onChange} />
        <TimeField
          id={`rule-window-start-${index}`}
          label="alertRules.start"
          value={value.start}
          onChange={(start) => onChange({ ...value, start })}
        />
        <TimeField
          id={`rule-window-end-${index}`}
          label="alertRules.end"
          value={value.end}
          onChange={(end) => onChange({ ...value, end })}
        />
      </FieldGroup>
      <div>
        <Button type="button" variant="outline" size="sm" disabled={only} onClick={onRemove}>
          {t('alertRules.removeWindow', { number: index + 1 })}
        </Button>
      </div>
    </FieldSet>
  );
}
function WindowList({ draft, onChange }: Props) {
  return (
    <>
      {draft.windows.map((window, index) => (
        <WindowFields
          key={window.key}
          value={window}
          index={index}
          only={draft.windows.length === 1}
          onChange={(value) =>
            onChange({
              ...draft,
              windows: draft.windows.map((item, i) => (i === index ? value : item)),
            })
          }
          onRemove={() =>
            onChange({ ...draft, windows: draft.windows.filter((_, i) => i !== index) })
          }
        />
      ))}
    </>
  );
}
function ScheduleWindows({ draft, onChange }: Props) {
  return (
    <>
      <FieldDescription>{t('alertRules.scheduleHint')}</FieldDescription>
      <Field>
        <FieldLabel htmlFor="rule-zone">{t('alertRules.zone')}</FieldLabel>
        <Input
          id="rule-zone"
          value={draft.timeZone}
          onChange={(event) => onChange({ ...draft, timeZone: event.target.value })}
        />
      </Field>
      <p className="text-sm text-muted-foreground">{t('alertRules.windowHint')}</p>
      <RuleWeekRuler windows={draft.windows} timeZone={draft.timeZone} />
      <WindowList draft={draft} onChange={onChange} />
      <div>
        <Button
          type="button"
          variant="outline"
          disabled={draft.windows.length >= 50}
          onClick={() =>
            onChange({
              ...draft,
              windows: [
                ...draft.windows,
                { key: nextDraftKey(), day: 1, start: '09:00', end: '17:00' },
              ],
            })
          }
        >
          {t('alertRules.addWindow')}
        </Button>
      </div>
    </>
  );
}
export function RuleScheduleFields({ draft, onChange }: Props) {
  return (
    <FieldSet className="gap-4">
      <Field orientation="horizontal">
        <FieldLabel className="items-center pointer-coarse:min-h-11" htmlFor="rule-schedule">
          <Checkbox
            id="rule-schedule"
            checked={draft.scheduleEnabled}
            onCheckedChange={(checked) => onChange({ ...draft, scheduleEnabled: checked === true })}
          />
          <span>{t('alertRules.schedule')}</span>
        </FieldLabel>
      </Field>
      {draft.scheduleEnabled && <ScheduleWindows draft={draft} onChange={onChange} />}
    </FieldSet>
  );
}

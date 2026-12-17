import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import type { ActivityKind, ActivityOutcome } from './activity-model';

const KINDS: ('all' | ActivityKind)[] = ['all', 'access', 'account', 'proposal', 'agent'];
const OUTCOMES: ('all' | ActivityOutcome)[] = ['all', 'success', 'failure', 'refused'];

/** Narrows the feed by what happened and how it ended. */
export function ActivityFilters({
  kind,
  outcome,
  onKind,
  onOutcome,
}: {
  kind: 'all' | ActivityKind;
  outcome: 'all' | ActivityOutcome;
  onKind: (kind: 'all' | ActivityKind) => void;
  onOutcome: (outcome: 'all' | ActivityOutcome) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={1}
        value={kind}
        onValueChange={(value) => value && onKind(value as 'all' | ActivityKind)}
        aria-label={t('activity.kindLabel')}
        className="max-w-full flex-wrap"
      >
        {KINDS.map((item) => (
          <ToggleGroupItem key={item} value={item} className="px-3 pointer-coarse:h-11">
            {t(`activity.kind.${item}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Field className="w-full sm:ml-auto sm:w-52">
        <FieldLabel htmlFor="activity-outcome">{t('activity.result')}</FieldLabel>
        <FormSelect
          id="activity-outcome"
          aria-label={t('activity.result')}
          value={outcome}
          onChange={(event) => onOutcome(event.target.value as 'all' | ActivityOutcome)}
        >
          {OUTCOMES.map((item) => (
            <FormSelectOption key={item} value={item}>
              {item === 'all' ? t('activity.result.all') : t(`activity.outcome.${item}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
    </div>
  );
}

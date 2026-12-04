import { INCIDENT_MESSAGE_MAX, type IncidentPhase } from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Switch } from '@homora/ui/switch';
import { Textarea } from '@homora/ui/textarea';
import { t } from '@/i18n';
import type { UpdateDraft } from './incident-updates-model';

type FieldProps = { idPrefix: string; draft: UpdateDraft; onChange: (draft: UpdateDraft) => void };

function PhaseField({
  idPrefix,
  draft,
  phases,
  onChange,
}: FieldProps & { phases: readonly IncidentPhase[] }) {
  return (
    <Field>
      <FieldLabel htmlFor={`${idPrefix}-phase`}>{t('incident.form.phase')}</FieldLabel>
      <FormSelect
        id={`${idPrefix}-phase`}
        value={draft.phase}
        onChange={(event) => {
          const phase = phases.find((item) => item === event.target.value);
          if (phase) onChange({ ...draft, phase });
        }}
      >
        {phases.map((phase) => (
          <FormSelectOption key={phase} value={phase}>
            {t(`incident.phase.${phase}`)}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

function MessageField({ idPrefix, draft, onChange }: FieldProps) {
  return (
    <Field>
      <FieldLabel htmlFor={`${idPrefix}-message`}>{t('incident.form.message')}</FieldLabel>
      <Textarea
        id={`${idPrefix}-message`}
        required
        rows={4}
        maxLength={INCIDENT_MESSAGE_MAX}
        value={draft.message}
        placeholder={t('incident.form.messagePlaceholder')}
        aria-describedby={`${idPrefix}-message-hint`}
        onChange={(event) => onChange({ ...draft, message: event.target.value })}
      />
      <FieldDescription id={`${idPrefix}-message-hint`}>
        {t('incident.form.messageHint', { max: INCIDENT_MESSAGE_MAX })} · {draft.message.length}/
        {INCIDENT_MESSAGE_MAX}
      </FieldDescription>
    </Field>
  );
}

function PublicField({ idPrefix, draft, onChange }: FieldProps) {
  return (
    <Field orientation="horizontal">
      <Switch
        id={`${idPrefix}-public`}
        checked={draft.isPublic}
        aria-describedby={`${idPrefix}-public-hint`}
        onCheckedChange={(isPublic) => onChange({ ...draft, isPublic })}
      />
      <FieldContent>
        <FieldLabel htmlFor={`${idPrefix}-public`}>{t('incident.form.public')}</FieldLabel>
        <FieldDescription id={`${idPrefix}-public-hint`}>
          {t('incident.form.publicHint')}
        </FieldDescription>
      </FieldContent>
    </Field>
  );
}

/** Phase, message and visibility of an update; used to report, to add and to edit. */
export function UpdateFields({
  phases,
  ...props
}: FieldProps & {
  /** Omitted when editing: the phase of an update never changes. */
  phases?: readonly IncidentPhase[];
}) {
  return (
    <FieldGroup className="gap-4">
      {phases && <PhaseField {...props} phases={phases} />}
      <MessageField {...props} />
      <PublicField {...props} />
    </FieldGroup>
  );
}

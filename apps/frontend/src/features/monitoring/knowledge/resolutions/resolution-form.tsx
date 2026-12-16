import { useState } from 'react';
import { toast } from 'sonner';
import { KNOWLEDGE_LIMITS } from '@homora/shared';
import type { ResolutionFields } from '@homora/contracts';
import { FieldGroup } from '@homora/ui/field';
import { t } from '@/i18n/index';
import { CauseField } from '../cause-field';
import { FormActions } from '../form-actions';
import { TextAreaField } from '../runbook-editor/index';
import { useSaveResolution, type ResolutionTarget } from './use-resolution-mutations';

const EMPTY: ResolutionFields = { cause: 'unknown', diagnosis: '', solution: '', prevention: '' };

/** Records or edits a solution. Cancelling changes nothing, least of all the incident. */
export function ResolutionForm({
  target,
  initial = EMPTY,
  onDone,
  onCancel,
}: {
  target: ResolutionTarget;
  initial?: ResolutionFields;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [fields, setFields] = useState(initial);
  const save = useSaveResolution(() => {
    toast.success(t('knowledge.saved'));
    onDone();
  });
  const set = (part: Partial<ResolutionFields>) => setFields((now) => ({ ...now, ...part }));
  return (
    <form
      aria-label={t('knowledge.record')}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ target, fields });
      }}
    >
      <p className="text-sm text-muted-foreground">{t('knowledge.secretWarning')}</p>
      <FieldGroup className="gap-4">
        <TextAreaField
          id="resolution-solution"
          label={t('knowledge.solution')}
          value={fields.solution}
          max={KNOWLEDGE_LIMITS.solution}
          rows={5}
          required
          onChange={(solution) => set({ solution })}
        />
        <CauseField value={fields.cause} onChange={(cause) => set({ cause })} />
        <TextAreaField
          id="resolution-diagnosis"
          label={t('knowledge.diagnosis')}
          value={fields.diagnosis}
          max={KNOWLEDGE_LIMITS.diagnosis}
          onChange={(diagnosis) => set({ diagnosis })}
        />
        <TextAreaField
          id="resolution-prevention"
          label={t('knowledge.prevention')}
          value={fields.prevention}
          max={KNOWLEDGE_LIMITS.prevention}
          onChange={(prevention) => set({ prevention })}
        />
      </FieldGroup>
      <FormActions
        error={save.error?.message}
        pending={save.isPending}
        disabled={fields.solution.trim() === ''}
        onCancel={onCancel}
      />
    </form>
  );
}

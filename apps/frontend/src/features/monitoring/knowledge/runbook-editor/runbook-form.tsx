import { useState } from 'react';
import { toast } from 'sonner';
import type { Runbook } from '@homora/contracts';
import { t } from '@/i18n/index';
import { FormActions } from '../form-actions';
import { MonitorPicker } from '../monitor-picker';
import { PendingChanges } from '../pending-changes';
import { fieldsOf, type RunbookDraft } from '../runbook-draft';
import { RunbookTextFields } from './runbook-fields';
import { StepsField } from './steps-field';
import { useSaveRunbook } from '../runbooks/index';

/** Creates a runbook, or saves a new revision of the one given. */
export function RunbookForm({
  runbook,
  initial,
  sourceResolutionId,
  onSaved,
  onCancel,
}: {
  runbook: Runbook | null;
  initial: RunbookDraft;
  sourceResolutionId?: number;
  onSaved: (saved: Runbook) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const save = useSaveRunbook((saved) => {
    toast.success(t('knowledge.runbook.saved'));
    onSaved(saved);
  });
  const change = (part: Partial<RunbookDraft>) => setDraft((now) => ({ ...now, ...part }));
  return (
    <form
      aria-label={t('knowledge.editor.title')}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ runbook, fields: fieldsOf(draft, sourceResolutionId) });
      }}
    >
      <p className="text-sm text-muted-foreground">{t('knowledge.secretWarning')}</p>
      <RunbookTextFields draft={draft} references={runbook?.references ?? []} onChange={change} />
      <StepsField steps={draft.steps} onChange={(steps) => change({ steps })} />
      <MonitorPicker
        selected={draft.monitorIds}
        onChange={(monitorIds) => change({ monitorIds })}
      />
      {runbook && <PendingChanges before={runbook.content} draft={draft} />}
      <FormActions
        error={save.error?.message}
        pending={save.isPending}
        disabled={draft.title.trim() === '' || draft.steps.some((step) => !step.title.trim())}
        label={t('knowledge.runbook.save')}
        onCancel={onCancel}
      />
    </form>
  );
}

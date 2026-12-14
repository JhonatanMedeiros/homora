import { useState } from 'react';
import type { Run } from '@homora/contracts';
import { KNOWLEDGE_LIMITS, type RunbookStep } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Label } from '@homora/ui/label';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n';
import { SafeMarkdown } from './markdown';
import { TextAreaField } from './text-field';
import { useSetStep } from './use-run-mutations';

/** One step of a run: ticked as it is done, with a private note. */
export function RunStepItem({ run, step }: { run: Run; step: RunbookStep }) {
  const saved = run.progress.find((item) => item.stepId === step.id);
  const done = saved?.done ?? false;
  const [draft, setDraft] = useState<string | null>(null);
  const note = draft ?? saved?.note ?? '';
  const save = useSetStep();
  const active = run.endedAt === null;
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start gap-2">
        <Checkbox
          id={`run-step-${step.id}`}
          className="mt-0.5"
          checked={done}
          disabled={!active || save.isPending}
          onCheckedChange={(checked) =>
            save.mutate({ run, stepId: step.id, done: checked === true, note })
          }
        />
        <Label htmlFor={`run-step-${step.id}`} className="min-w-0 break-words">
          {step.title}
        </Label>
      </div>
      {step.detail && <SafeMarkdown text={step.detail} references={run.references} />}
      {active ? (
        <>
          <TextAreaField
            id={`run-note-${step.id}`}
            label={t('knowledge.run.stepNote', { step: step.title })}
            value={note}
            max={KNOWLEDGE_LIMITS.note}
            rows={1}
            onChange={setDraft}
          />
          {draft !== null && draft !== (saved?.note ?? '') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              disabled={save.isPending}
              onClick={() =>
                save.mutate(
                  { run, stepId: step.id, done, note: draft },
                  { onSuccess: () => setDraft(null) },
                )
              }
            >
              {t('knowledge.run.saveNote')}
            </Button>
          )}
        </>
      ) : (
        note && <p className="text-sm break-words whitespace-pre-wrap">{note}</p>
      )}
      <FormError>{save.error?.message}</FormError>
    </li>
  );
}

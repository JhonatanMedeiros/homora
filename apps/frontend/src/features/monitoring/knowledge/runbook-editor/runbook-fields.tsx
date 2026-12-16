import { useState } from 'react';
import { KNOWLEDGE_LIMITS } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n/index';
import { SafeMarkdown } from '../markdown';
import type { RunbookDraft } from '../runbook-draft';
import { TextAreaField } from '../text-field';
import type { RunbookRef } from '../safe-url';

type Props = {
  draft: RunbookDraft;
  references: readonly RunbookRef[];
  onChange: (part: Partial<RunbookDraft>) => void;
};

function Instructions({ draft, references, onChange }: Props) {
  const [preview, setPreview] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <TextAreaField
        id="runbook-instructions"
        label={t('knowledge.editor.instructions')}
        value={draft.instructions}
        max={KNOWLEDGE_LIMITS.instructions}
        rows={8}
        onChange={(instructions) => onChange({ instructions })}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        aria-pressed={preview}
        onClick={() => setPreview((now) => !now)}
      >
        {t('knowledge.editor.preview')}
      </Button>
      {preview && (
        <div
          role="region"
          aria-label={t('knowledge.editor.preview')}
          className="rounded-md border p-3"
        >
          <SafeMarkdown text={draft.instructions} references={references} />
        </div>
      )}
    </div>
  );
}

/** The text of a runbook: what it is, when it applies and how to go about it. */
export function RunbookTextFields(props: Props) {
  const { draft, onChange } = props;
  return (
    <>
      <Field>
        <FieldLabel htmlFor="runbook-title">{t('knowledge.runbook.title')}</FieldLabel>
        <Input
          id="runbook-title"
          required
          maxLength={KNOWLEDGE_LIMITS.title}
          value={draft.title}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </Field>
      <TextAreaField
        id="runbook-purpose"
        label={t('knowledge.runbook.purpose')}
        value={draft.purpose}
        max={KNOWLEDGE_LIMITS.purpose}
        rows={2}
        onChange={(purpose) => onChange({ purpose })}
      />
      <TextAreaField
        id="runbook-applicability"
        label={t('knowledge.runbook.applicability')}
        value={draft.applicability}
        max={KNOWLEDGE_LIMITS.applicability}
        rows={2}
        onChange={(applicability) => onChange({ applicability })}
      />
      <Instructions {...props} />
    </>
  );
}

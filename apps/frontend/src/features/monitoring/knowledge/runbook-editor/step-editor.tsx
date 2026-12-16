import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { KNOWLEDGE_LIMITS } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n/index';
import { TextAreaField } from '../text-field';

/** `key` only tells fields apart while editing; `id` is the saved step's. */
export type DraftStep = { key: string; id?: string; title: string; detail: string };

function StepButtons({
  number,
  last,
  onMove,
  onRemove,
}: {
  number: number;
  last: boolean;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        disabled={number === 1}
        aria-label={t('knowledge.editor.moveUp', { number })}
        onClick={() => onMove(-1)}
      >
        <ArrowUp />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        disabled={last}
        aria-label={t('knowledge.editor.moveDown', { number })}
        onClick={() => onMove(1)}
      >
        <ArrowDown />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label={t('knowledge.editor.removeStep', { number })}
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </div>
  );
}

export function StepEditor({
  step,
  number,
  last,
  onChange,
  onMove,
  onRemove,
}: {
  step: DraftStep;
  number: number;
  last: boolean;
  onChange: (part: Partial<DraftStep>) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex flex-wrap items-end gap-2">
        <Field className="min-w-0 flex-1 basis-48">
          <FieldLabel htmlFor={`step-${step.key}`}>
            {t('knowledge.editor.step', { number })}
          </FieldLabel>
          <Input
            id={`step-${step.key}`}
            required
            maxLength={KNOWLEDGE_LIMITS.stepTitle}
            value={step.title}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        </Field>
        <StepButtons number={number} last={last} onMove={onMove} onRemove={onRemove} />
      </div>
      <TextAreaField
        id={`step-detail-${step.key}`}
        label={t('knowledge.editor.stepDetail', { number })}
        value={step.detail}
        max={KNOWLEDGE_LIMITS.stepDetail}
        rows={2}
        onChange={(detail) => onChange({ detail })}
      />
    </li>
  );
}

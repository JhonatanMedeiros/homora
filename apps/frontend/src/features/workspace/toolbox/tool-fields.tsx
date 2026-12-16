import type { ReactNode } from 'react';
import { Field, FieldError, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Textarea } from '@homora/ui/textarea';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

const sensitive = {
  spellCheck: false,
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'off',
  'data-1p-ignore': true,
  'data-lpignore': 'true',
} as const;

type EditorProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
  error?: string;
  list?: string;
};

/** A single-line field the browser is asked not to store, correct or spellcheck. */
export function ToolTextField({
  id,
  label,
  value,
  onChange,
  describedBy,
  error,
  list,
}: EditorProps) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={[describedBy, errorId].filter(Boolean).join(' ') || undefined}
        aria-invalid={error ? true : undefined}
        className="font-mono"
        list={list}
        {...sensitive}
      />
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </Field>
  );
}

/** A plain-text editor. The browser is asked not to store, correct or spellcheck it. */
export function ToolEditor({ id, label, value, onChange, describedBy, error }: EditorProps) {
  const errorId = error ? `${id}-error` : undefined;
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={[describedBy, errorId].filter(Boolean).join(' ') || undefined}
        aria-invalid={error ? true : undefined}
        className="field-sizing-fixed min-h-40 w-full max-w-full font-mono"
        {...sensitive}
      />
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </Field>
  );
}

export function ToolOutput({
  label,
  children,
  live = false,
}: {
  label: string;
  children: ReactNode;
  live?: boolean;
}) {
  return (
    <div aria-live={live ? 'polite' : undefined} className="flex min-w-0 flex-col gap-2">
      <h2 className="text-lg font-medium">{label}</h2>
      {children}
    </div>
  );
}

export function ToolColumns({ input, output }: { input: ReactNode; output: ReactNode }) {
  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
      <div className="min-w-0">{input}</div>
      <div className="min-w-0">{output}</div>
    </div>
  );
}

type FileProps = {
  id: string;
  accept: string;
  onPick: (file: File) => void;
};

/** Explicit local file choice. The control forgets the file after the owner reads it. */
export function ToolFileButton({ id, accept, onPick }: FileProps) {
  return (
    <>
      <Input
        id={id}
        type="file"
        tabIndex={-1}
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onPick(file);
        }}
      />
      <Button type="button" variant="outline" onClick={() => document.getElementById(id)?.click()}>
        {t('tools.openFile')}
      </Button>
    </>
  );
}

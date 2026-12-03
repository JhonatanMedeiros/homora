import { toast } from 'sonner';
import { useState, type FormEvent } from 'react';
import type { UpdateDraft } from './incident-updates-model';

const EMPTY: UpdateDraft = { phase: 'investigating', message: '', isPublic: false };

/** The draft, the busy flag and the error of a form that sends one update. */
export function useUpdateSubmit(
  send: (draft: UpdateDraft) => Promise<unknown>,
  texts: { done: string; error: string },
  onDone: () => void,
) {
  const [draft, setDraft] = useState<UpdateDraft>(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await send(draft);
      toast.success(texts.done);
      setDraft((current) => ({ ...current, message: '' }));
      onDone();
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : texts.error;
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return {
    draft,
    setDraft,
    error,
    saving,
    blocked: saving || draft.message.trim() === '',
    onSubmit: (event: FormEvent) => void submit(event),
  };
}

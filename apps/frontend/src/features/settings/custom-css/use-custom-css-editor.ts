import { useState } from 'react';
import { toast } from 'sonner';
import { customCssProblem } from '@homora/shared';
import { useIsMobile } from '@/hooks/use-mobile';
import { t } from '@/i18n/index';
import { useCustomCss } from './use-custom-css';

/** The stylesheet being edited, what it is missing to be saved, and the actions that save it. */
export function useCustomCssEditor() {
  const { css: saved, enabled, failed, safe, saveCss, setEnabled } = useCustomCss();
  const phone = useIsMobile();
  const [lastSaved, setLastSaved] = useState(saved);
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState<'save' | 'switch' | 'reset' | null>(null);
  const [error, setError] = useState('');
  // The stored text arrived or changed: start the draft from it.
  if (saved !== lastSaved) {
    setLastSaved(saved);
    setDraft(saved);
  }
  const problem = customCssProblem(draft);
  const dirty = draft !== saved;
  const size = new TextEncoder().encode(draft).length;
  const status = problem
    ? t('css.status.invalid')
    : dirty
      ? t('css.status.unsaved')
      : t('css.status.saved');

  const run = async (
    kind: 'save' | 'switch' | 'reset',
    action: () => Promise<{ ok: boolean; message?: string }>,
    done?: string,
  ) => {
    setBusy(kind);
    setError('');
    const result = await action();
    setBusy(null);
    if (result.ok) {
      if (done) toast.success(done);
    } else {
      const message = result.message || t('css.error');
      setError(message);
      toast.error(message);
    }
  };
  return {
    saved,
    enabled,
    failed,
    safe,
    saveCss,
    setEnabled,
    phone,
    draft,
    setDraft,
    busy,
    error,
    setError,
    problem,
    dirty,
    size,
    status,
    run,
  };
}

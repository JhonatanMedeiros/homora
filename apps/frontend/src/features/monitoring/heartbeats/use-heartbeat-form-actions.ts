import { useState, type FormEvent } from 'react';
import { heartbeatRoutes, type Heartbeat, type HeartbeatInput } from '@homora/contracts';
import { t } from '@/i18n';
import { api, explained } from '@/lib/api-client';
import { parseHeartbeatForm, type HeartbeatFormValues } from './use-heartbeat-form-values';

type Preview = { scheduledAt: number; deadline: number }[];
type Save = (id: number | null, input: HeartbeatInput) => Promise<void>;
export function useHeartbeatFormActions(
  values: HeartbeatFormValues,
  draft: Heartbeat | null,
  onClose: () => void,
  onSave: Save,
) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'save' | 'preview' | null>(null);
  const [preview, setPreview] = useState<Preview>([]);
  const [previewKey, setPreviewKey] = useState('');
  async function run(kind: 'save' | 'preview', work: (value: HeartbeatInput) => Promise<void>) {
    const value = parseHeartbeatForm(values);
    if (!value) {
      setError(t('heartbeat.saveFailed'));
      return;
    }
    setBusy(kind);
    setError('');
    try {
      await work(value);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('heartbeat.saveFailed'));
      if (kind === 'preview') setPreview([]);
    } finally {
      setBusy(null);
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    return run('save', async (value) => {
      await onSave(draft?.id ?? null, value);
      onClose();
    });
  };
  const showPreview = () =>
    run('preview', async (value) => {
      const result = await requestPreview(value);
      setPreview(result);
      setPreviewKey(values.key);
    });
  return {
    error,
    busy,
    preview: previewKey === values.key ? preview : [],
    setPreview,
    submit,
    showPreview,
  };
}

function requestPreview(value: HeartbeatInput) {
  return explained(
    api.request(heartbeatRoutes.preview, {
      body: { schedule: value.schedule, toleranceMs: value.toleranceMs },
    }),
    t('heartbeat.saveFailed'),
  );
}

import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import { publicStatus, type PublicStatusAdmin as Admin } from '@homora/contracts';
import { api } from '@/lib/api-client';

type Message = { kind: 'ok' | 'error'; text: string };

/** Public status administration state and API operations for its settings screen. */
export function usePublicStatusSettings() {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .request(publicStatus.admin, { signal: controller.signal })
      .then((data) => {
        setAdmin(data);
        setTitle(data.title);
        setDescription(data.description ?? '');
        return null;
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage({ kind: 'error', text: t('settings.public.error') });
      });
    return () => controller.abort();
  }, []);

  async function update(patch: { enabled?: boolean; title?: string; description?: string }) {
    setSaving(true);
    setMessage(null);
    try {
      const data = await api.request(publicStatus.setAdmin, { body: patch });
      setAdmin(data);
      setTitle(data.title);
      setDescription(data.description ?? '');
      toast.success(t('settings.public.saved'));
    } catch {
      setMessage({ kind: 'error', text: t('settings.public.error') });
      toast.error(t('settings.public.error'));
    } finally {
      setSaving(false);
    }
  }

  return {
    admin,
    title,
    setTitle,
    description,
    setDescription,
    message,
    setMessage,
    saving,
    update,
  };
}

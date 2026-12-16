import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n/index';
import { notifications } from '@homora/contracts';
import { api } from '@/lib/api-client';

type Smtp = {
  host: string;
  port: number;
  tlsMode: 'starttls' | 'implicit';
  allowPrivate: boolean;
  username: string;
  password: string;
  fromAddress: string;
};
const blank: Smtp = {
  host: '',
  port: 587,
  tlsMode: 'starttls',
  allowPrivate: false,
  username: '',
  password: '',
  fromAddress: '',
};

export function useSmtpSettings() {
  const [form, setForm] = useState<Smtp | null>(null);
  const [recipient, setRecipient] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api
      .request(notifications.smtp, { signal: controller.signal })
      .then((data) => setForm(data ? { ...data, password: '' } : blank))
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);
  /** Sends a test message, or saves the form once it has loaded. */
  function send(test: boolean) {
    if (test) return api.request(notifications.testSmtp, { body: { recipient } });
    return form && api.request(notifications.setSmtp, { body: form });
  }
  async function submit(test: boolean) {
    setBusy(true);
    try {
      await send(test);
      if (!test) setForm((current) => current && { ...current, password: '' });
      toast.success(t(test ? 'notifications.success' : 'notifications.saved'));
    } catch {
      toast.error(t('notifications.error'));
    } finally {
      setBusy(false);
    }
  }
  return { form, setForm, recipient, setRecipient, busy, error, submit };
}

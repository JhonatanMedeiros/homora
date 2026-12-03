import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n';
import { objectOf, readJson } from '@/lib/response';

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
function readSettings(response: Response) {
  return readJson(response, (value) =>
    value === null
      ? null
      : objectOf<Omit<Smtp, 'password'>>({
          host: 'string',
          port: 'number',
          tlsMode: 'string',
          allowPrivate: 'boolean',
          username: 'string',
          fromAddress: 'string',
        })(value),
  );
}

export function useSmtpSettings() {
  const [form, setForm] = useState<Smtp | null>(null);
  const [recipient, setRecipient] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/notifications/smtp', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await readSettings(response);
        return setForm(data ? { ...data, password: '' } : blank);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);
  async function submit(test: boolean) {
    setBusy(true);
    try {
      const response = await fetch(
        test ? '/api/notifications/smtp/test' : '/api/notifications/smtp',
        {
          method: test ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(test ? { recipient } : form),
        },
      );
      if (!response.ok) throw new Error();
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

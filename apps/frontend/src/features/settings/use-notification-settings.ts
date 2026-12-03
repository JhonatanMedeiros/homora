import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { apiError, getLocale, t, type Locale } from '@/i18n';
import { listOf, objectOf, readJson } from '@/lib/response';

type Channel = {
  id: number;
  name: string;
  type: 'webhook' | 'telegram' | 'ntfy' | 'discord' | 'slack' | 'email';
  locale: Locale;
  enabled: boolean;
  allowPrivate: boolean;
  includeUrl: boolean;
  lastSentAt: string | null;
  lastError: string | null;
  failures: number;
  recipients?: string[];
};
type Form = Pick<
  Channel,
  'name' | 'type' | 'locale' | 'enabled' | 'allowPrivate' | 'includeUrl'
> & {
  destination: string;
  token: string;
  chatId: string;
  signingSecret: string;
  clearSigningSecret: boolean;
  recipients: string;
};
const blank = (): Form => ({
  name: '',
  type: 'webhook',
  locale: getLocale(),
  enabled: true,
  allowPrivate: false,
  includeUrl: false,
  destination: '',
  token: '',
  chatId: '',
  signingSecret: '',
  clearSigningSecret: false,
  recipients: '',
});

/** Old rows store these safe English strings; translate them without rewriting the database. */
export function notificationErrorMessage(error: string): string {
  if (/^HTTP \d{3}$/.test(error)) return error;
  if (error === 'Queue full') return t('notifications.queueFull');
  return t('apiError.notification-delivery-failed');
}

export function useNotificationSettings() {
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const [openType, setOpenType] = useState<Channel['type'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  async function refresh() {
    const response = await fetch('/api/notifications/channels');
    if (!response.ok) throw new Error();
    setChannels(await readJson(response, listOf(objectOf<Channel>({ id: 'number' }))));
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/notifications/channels', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return readJson(response, listOf(objectOf<Channel>({ id: 'number' })));
      })
      .then(setChannels)
      .catch(() => {
        if (!controller.signal.aborted) setMessage({ error: true, text: t('notifications.error') });
      });
    return () => controller.abort();
  }, []);
  function edit(channel: Channel) {
    setEditing(channel.id);
    setOpenType(channel.type);
    setForm({
      ...blank(),
      name: channel.name,
      type: channel.type,
      locale: channel.locale ?? 'en',
      enabled: channel.enabled,
      allowPrivate: channel.allowPrivate,
      includeUrl: channel.includeUrl,
      recipients: channel.recipients?.join(', ') ?? '',
    });
    setMessage(null);
  }
  function reset() {
    setEditing(null);
    setOpenType(null);
    setForm(blank());
  }
  function add(type: Channel['type']) {
    setEditing(null);
    setOpenType(type);
    setForm({ ...blank(), type });
    setMessage(null);
  }
  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(
        `/api/notifications/channels${editing === null ? '' : `/${editing}`}`,
        {
          method: editing === null ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            recipients:
              form.type === 'email'
                ? form.recipients
                    .split(',')
                    .map((value) => value.trim())
                    .filter(Boolean)
                : undefined,
          }),
        },
      );
      if (!response.ok) throw new Error();
      await refresh();
      reset();
      toast.success(t('notifications.saved'));
    } catch {
      setMessage({ error: true, text: t('notifications.error') });
      toast.error(t('notifications.error'));
    } finally {
      setBusy(false);
    }
  }
  async function action(channel: Channel, action: 'test' | 'delete') {
    if (action === 'delete' && !window.confirm(t('notifications.confirmDelete'))) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(
        `/api/notifications/channels/${channel.id}${action === 'test' ? '/test' : ''}`,
        { method: action === 'test' ? 'POST' : 'DELETE' },
      );
      if (!response.ok) {
        const body = await readJson(response, objectOf<{ code?: string; error?: string }>());
        throw new Error(
          /^HTTP \d{3}$/.test(body.error ?? '')
            ? body.error
            : apiError(body, t('notifications.error')),
        );
      }
      if (action === 'test') {
        toast.success(t('notifications.success'));
      }
      if (editing === channel.id && action === 'delete') reset();
      await refresh();
      if (action === 'delete') toast.success(t('notifications.removed'));
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : t('notifications.error'),
      });
      toast.error(error instanceof Error ? error.message : t('notifications.error'));
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  return {
    channels,
    form,
    setForm,
    editing,
    openType,
    busy,
    message,
    setMessage,
    edit,
    reset,
    add,
    save,
    action,
  };
}

import { toast } from 'sonner';
import { useState } from 'react';
import { notifications, type NotificationChannel as Channel } from '@homora/contracts';
import { getLocale, t } from '@/i18n/index';
import { ApiError, api, apiErrorText } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';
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

const refresh = () => invalidate(notifications.channels);

export function useNotificationSettings() {
  const channelQuery = useApiQuery(notifications.channels);
  const channels = channelQuery.data ?? null;
  const [form, setForm] = useState<Form>(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const [openType, setOpenType] = useState<Channel['type'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  // A failed read shows the error once; the next action clears it until the read fails again.
  const [seenError, setSeenError] = useState(false);
  if (seenError !== channelQuery.isError) {
    setSeenError(channelQuery.isError);
    if (channelQuery.isError) setMessage({ error: true, text: t('notifications.error') });
  }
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
      const body = {
        ...form,
        recipients:
          form.type === 'email'
            ? form.recipients
                .split(',')
                .map((value) => value.trim())
                .filter(Boolean)
            : undefined,
      };
      if (editing === null) await api.request(notifications.createChannel, { body });
      else await api.request(notifications.updateChannel, { params: { id: editing }, body });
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
  async function action(channel: Channel, kind: 'test' | 'delete') {
    if (kind === 'delete' && !window.confirm(t('notifications.confirmDelete'))) return;
    setBusy(true);
    setMessage(null);
    try {
      try {
        const target = { params: { id: channel.id } };
        if (kind === 'test') await api.request(notifications.testChannel, target);
        else await api.request(notifications.removeChannel, target);
      } catch (error) {
        // A failed delivery answers the destination's own status, which needs no translation.
        const sent = error instanceof ApiError && error.body;
        const status =
          sent && typeof sent === 'object' && 'error' in sent && typeof sent.error === 'string'
            ? sent.error
            : '';
        throw new Error(
          /^HTTP \d{3}$/.test(status) ? status : apiErrorText(error, t('notifications.error')),
          { cause: error },
        );
      }
      if (kind === 'test') {
        toast.success(t('notifications.success'));
      }
      if (editing === channel.id && kind === 'delete') reset();
      await refresh();
      if (kind === 'delete') toast.success(t('notifications.removed'));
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

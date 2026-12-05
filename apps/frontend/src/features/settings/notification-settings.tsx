import { Spinner } from '@homora/ui/spinner';
import { useState } from 'react';
import { Bell, Mail, MessageSquare, Plus, Send, Webhook } from 'lucide-react';
import { SectionTitle } from '@/components/section-title';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t, formatDateTime } from '@/i18n';
import { SectionSkeleton } from '@/components/skeletons';
import { SmtpSettings } from './smtp-settings';
import { notificationErrorMessage, useNotificationSettings } from './use-notification-settings';

export function NotificationSettings() {
  const [search, setSearch] = useState('');
  const {
    channels,
    form,
    setForm,
    editing,
    openType,
    busy,
    message,
    edit,
    reset,
    add,
    save,
    action,
  } = useNotificationSettings();
  const groups = [
    {
      type: 'email' as const,
      title: 'notifications.email' as const,
      hint: 'notifications.emailHint' as const,
      add: 'notifications.addEmail' as const,
      empty: 'notifications.noEmail' as const,
      icon: Mail,
    },
    {
      type: 'webhook' as const,
      title: 'notifications.webhooks' as const,
      hint: 'notifications.webhooksHint' as const,
      add: 'notifications.addWebhook' as const,
      empty: 'notifications.noWebhooks' as const,
      icon: Webhook,
    },
    {
      type: 'telegram' as const,
      title: 'notifications.telegram' as const,
      hint: 'notifications.telegramHint' as const,
      add: 'notifications.addTelegram' as const,
      empty: 'notifications.noTelegram' as const,
      icon: Send,
    },
    {
      type: 'ntfy' as const,
      title: 'notifications.ntfy' as const,
      hint: 'notifications.ntfyHint' as const,
      add: 'notifications.addNtfy' as const,
      empty: 'notifications.noNtfy' as const,
      icon: Bell,
    },
    {
      type: 'discord' as const,
      title: 'notifications.discord' as const,
      hint: 'notifications.discordHint' as const,
      add: 'notifications.addDiscord' as const,
      empty: 'notifications.noDiscord' as const,
      icon: MessageSquare,
    },
    {
      type: 'slack' as const,
      title: 'notifications.slack' as const,
      hint: 'notifications.slackHint' as const,
      add: 'notifications.addSlack' as const,
      empty: 'notifications.noSlack' as const,
      icon: MessageSquare,
    },
  ];
  return (
    <section aria-labelledby="notifications-title" className="flex flex-col gap-8">
      <div>
        <h2 id="notifications-title" className="text-xl">
          {t('notifications.title')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('notifications.hint')}</p>
      </div>
      {message && (
        <div role="status">
          <Alert variant={message.error ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        </div>
      )}
      {!channels && !message?.error && <SectionSkeleton label={t('notifications.loading')} />}
      {channels && channels.length > 0 && (
        <div className="flex flex-col gap-2">
          <label htmlFor="notification-search" className="text-sm font-medium">
            {t('notifications.search')}
          </label>
          <Input
            id="notification-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('notifications.searchHint')}
            disabled={openType !== null}
          />
        </div>
      )}
      {channels &&
        search.trim() &&
        !channels.some((channel) => {
          const group = groups.find((item) => item.type === channel.type);
          return `${channel.name} ${group ? t(group.title) : channel.type}`
            .toLocaleLowerCase()
            .includes(search.trim().toLocaleLowerCase());
        }) && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('notifications.noSearchResults')}
          </p>
        )}
      {channels &&
        groups.map((group) => {
          const allItems = channels.filter((channel) => channel.type === group.type);
          const query = search.trim().toLocaleLowerCase();
          const items = allItems.filter((channel) =>
            `${channel.name} ${t(group.title)}`.toLocaleLowerCase().includes(query),
          );
          const active = openType === group.type;
          if (query && items.length === 0 && !active) return null;
          return (
            <section
              key={group.type}
              aria-labelledby={`notifications-${group.type}-title`}
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1">
                <SectionTitle
                  id={`notifications-${group.type}-title`}
                  count={allItems.length}
                  actions={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || openType !== null}
                      onClick={() => add(group.type)}
                    >
                      <Plus data-icon="inline-start" />
                      {t(group.add)}
                    </Button>
                  }
                >
                  {t(group.title)}
                </SectionTitle>
                <p className="text-sm text-muted-foreground">{t(group.hint)}</p>
              </div>
              {items.length === 0 && !active && (
                <p className="text-sm text-muted-foreground">{t(group.empty)}</p>
              )}
              {items.map((channel) => (
                <div
                  key={channel.id}
                  className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-start gap-3">
                      <group.icon
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      />
                      <div>
                        <h3 className="font-medium">{channel.name}</h3>
                        {!channel.enabled && (
                          <p className="text-sm text-muted-foreground">
                            {t('notifications.disabled')}
                          </p>
                        )}
                      </div>
                    </div>
                    {channel.lastSentAt && (
                      <p className="text-sm">
                        {t('notifications.lastSent', { date: formatDateTime(channel.lastSentAt) })}
                      </p>
                    )}
                    {channel.lastError && (
                      <p className="text-sm">
                        {t('notifications.failed', {
                          error: notificationErrorMessage(channel.lastError),
                        })}{' '}
                        · {t('notifications.failures', { count: channel.failures })}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || openType !== null}
                      onClick={() => edit(channel)}
                    >
                      {t('notifications.edit')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void action(channel, 'test')}
                    >
                      {t('notifications.test')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void action(channel, 'delete')}
                    >
                      {t('notifications.delete')}
                    </Button>
                  </div>
                </div>
              ))}
              {active && (
                <div className="flex flex-col gap-4 rounded-lg border p-4">
                  <h3 className="font-medium">
                    {editing === null
                      ? t(
                          group.type === 'email'
                            ? 'notifications.newEmail'
                            : group.type === 'webhook'
                              ? 'notifications.newWebhook'
                              : group.type === 'ntfy'
                                ? 'notifications.newNtfy'
                                : group.type === 'discord'
                                  ? 'notifications.newDiscord'
                                  : group.type === 'slack'
                                    ? 'notifications.newSlack'
                                    : 'notifications.newTelegram',
                        )
                      : t('notifications.editChannel', { name: form.name })}
                  </h3>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void save();
                    }}
                  >
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor="notification-name">
                          {t('notifications.name')}
                        </FieldLabel>
                        <Input
                          id="notification-name"
                          required
                          maxLength={100}
                          value={form.name}
                          onChange={(event) => setForm({ ...form, name: event.target.value })}
                        />
                      </Field>
                      {form.type === 'email' ? (
                        <Field>
                          <FieldLabel htmlFor="notification-recipients">
                            {t('notifications.recipients')}
                          </FieldLabel>
                          <Input
                            id="notification-recipients"
                            required
                            value={form.recipients}
                            onChange={(event) =>
                              setForm({ ...form, recipients: event.target.value })
                            }
                          />
                        </Field>
                      ) : form.type === 'telegram' ? (
                        <>
                          <Field>
                            <FieldLabel htmlFor="notification-token">
                              {t('notifications.token')}
                            </FieldLabel>
                            <Input
                              id="notification-token"
                              type="password"
                              autoComplete="off"
                              required={editing === null}
                              value={form.token}
                              onChange={(event) => setForm({ ...form, token: event.target.value })}
                            />
                            {editing !== null && (
                              <FieldDescription>{t('notifications.keep')}</FieldDescription>
                            )}
                          </Field>
                          <Field>
                            <FieldLabel htmlFor="notification-chat">
                              {t('notifications.chat')}
                            </FieldLabel>
                            <Input
                              id="notification-chat"
                              type="password"
                              autoComplete="off"
                              required={editing === null}
                              value={form.chatId}
                              onChange={(event) => setForm({ ...form, chatId: event.target.value })}
                            />
                            {editing !== null && (
                              <FieldDescription>{t('notifications.keep')}</FieldDescription>
                            )}
                          </Field>
                        </>
                      ) : (
                        <>
                          <Field>
                            <FieldLabel htmlFor="notification-destination">
                              {t(
                                form.type === 'ntfy'
                                  ? 'notifications.urlNtfy'
                                  : form.type === 'discord'
                                    ? 'notifications.urlDiscord'
                                    : form.type === 'slack'
                                      ? 'notifications.urlSlack'
                                      : 'notifications.url',
                              )}
                            </FieldLabel>
                            <Input
                              id="notification-destination"
                              type="password"
                              autoComplete="off"
                              required={editing === null}
                              value={form.destination}
                              onChange={(event) =>
                                setForm({ ...form, destination: event.target.value })
                              }
                            />
                            {editing !== null && (
                              <FieldDescription>{t('notifications.keep')}</FieldDescription>
                            )}
                          </Field>
                          {form.type === 'webhook' && (
                            <Field>
                              <FieldLabel htmlFor="notification-signing-secret">
                                {t('notifications.signingSecret')}
                              </FieldLabel>
                              <Input
                                id="notification-signing-secret"
                                type="text"
                                autoComplete="off"
                                maxLength={256}
                                value={form.signingSecret}
                                onChange={(event) =>
                                  setForm({
                                    ...form,
                                    signingSecret: event.target.value,
                                    clearSigningSecret: false,
                                  })
                                }
                              />
                              <FieldDescription>{t('notifications.signingHint')}</FieldDescription>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={() => {
                                    const bytes = crypto.getRandomValues(new Uint8Array(32));
                                    setForm({
                                      ...form,
                                      signingSecret: Array.from(bytes, (byte) =>
                                        byte.toString(16).padStart(2, '0'),
                                      ).join(''),
                                      clearSigningSecret: false,
                                    });
                                  }}
                                >
                                  {t('notifications.generateSecret')}
                                </Button>
                                {editing !== null && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                      setForm({
                                        ...form,
                                        signingSecret: '',
                                        clearSigningSecret: true,
                                      })
                                    }
                                  >
                                    {t('notifications.clearSecret')}
                                  </Button>
                                )}
                              </div>
                              {form.clearSigningSecret && (
                                <FieldDescription>
                                  {t('notifications.secretWillClear')}
                                </FieldDescription>
                              )}
                            </Field>
                          )}
                          {form.type === 'ntfy' && (
                            <Field>
                              <FieldLabel htmlFor="notification-token">
                                {t('notifications.ntfyToken')}
                              </FieldLabel>
                              <Input
                                id="notification-token"
                                type="password"
                                autoComplete="off"
                                value={form.token}
                                onChange={(event) =>
                                  setForm({ ...form, token: event.target.value })
                                }
                              />
                              {editing !== null && (
                                <FieldDescription>{t('notifications.keep')}</FieldDescription>
                              )}
                            </Field>
                          )}
                        </>
                      )}
                      {form.type !== 'webhook' && (
                        <Field>
                          <FieldLabel htmlFor="notification-locale">
                            {t('notifications.language')}
                          </FieldLabel>
                          <FormSelect
                            id="notification-locale"
                            value={form.locale}
                            onChange={(event) =>
                              setForm({
                                ...form,
                                locale: event.target.value === 'pt-BR' ? 'pt-BR' : 'en',
                              })
                            }
                          >
                            <FormSelectOption value="en">English</FormSelectOption>
                            <FormSelectOption value="pt-BR">Português (Brasil)</FormSelectOption>
                          </FormSelect>
                          <FieldDescription>{t('notifications.languageHint')}</FieldDescription>
                        </Field>
                      )}
                      {(
                        [
                          'enabled',
                          ...(form.type === 'webhook' || form.type === 'ntfy'
                            ? ['allowPrivate' as const]
                            : []),
                          'includeUrl',
                        ] as const
                      ).map((key) => (
                        <Field orientation="horizontal" key={key}>
                          <Checkbox
                            id={`notification-${key}`}
                            checked={form[key]}
                            onCheckedChange={(value) => setForm({ ...form, [key]: value === true })}
                          />
                          <FieldLabel htmlFor={`notification-${key}`}>
                            {t(
                              key === 'allowPrivate'
                                ? 'notifications.private'
                                : key === 'includeUrl'
                                  ? 'notifications.includeUrl'
                                  : 'notifications.enabled',
                            )}
                          </FieldLabel>
                        </Field>
                      ))}
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" disabled={busy}>
                          {busy && <Spinner data-icon="inline-start" />}
                          {t('notifications.save')}
                        </Button>
                        {
                          <Button type="button" variant="outline" disabled={busy} onClick={reset}>
                            {t('notifications.cancelForm')}
                          </Button>
                        }
                      </div>
                    </FieldGroup>
                  </form>
                </div>
              )}
            </section>
          );
        })}
      <SmtpSettings />
    </section>
  );
}

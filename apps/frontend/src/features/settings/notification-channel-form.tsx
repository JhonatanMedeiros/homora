import { Spinner } from '@homora/ui/spinner';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { useNotificationSettings } from './use-notification-settings';

import type { ChannelGroup } from './notification-channel-groups';

type NotificationSettingsState = ReturnType<typeof useNotificationSettings>;

/** Adds or edits a channel of one kind. */
export function ChannelForm({
  settings,
  group,
}: {
  settings: NotificationSettingsState;
  group: ChannelGroup;
}) {
  const { form, setForm, editing, busy, reset, save } = settings;
  return (
    <>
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
              <FieldLabel htmlFor="notification-name">{t('notifications.name')}</FieldLabel>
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
                  onChange={(event) => setForm({ ...form, recipients: event.target.value })}
                />
              </Field>
            ) : form.type === 'telegram' ? (
              <>
                <Field>
                  <FieldLabel htmlFor="notification-token">{t('notifications.token')}</FieldLabel>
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
                  <FieldLabel htmlFor="notification-chat">{t('notifications.chat')}</FieldLabel>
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
                    onChange={(event) => setForm({ ...form, destination: event.target.value })}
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
                      <FieldDescription>{t('notifications.secretWillClear')}</FieldDescription>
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
                      onChange={(event) => setForm({ ...form, token: event.target.value })}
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
                <FieldLabel htmlFor="notification-locale">{t('notifications.language')}</FieldLabel>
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
    </>
  );
}

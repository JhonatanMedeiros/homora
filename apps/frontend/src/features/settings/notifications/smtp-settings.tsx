import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';
import { useSmtpSettings } from './use-smtp-settings';

type SmtpForm = NonNullable<ReturnType<typeof useSmtpSettings>['form']>;
type FieldsProps = { form: SmtpForm; setForm: ReturnType<typeof useSmtpSettings>['setForm'] };
function SmtpAddressFields({ form, setForm }: FieldsProps) {
  return (
    <>
      {' '}
      {(
        [
          ['host', 'notifications.smtpHost'],
          ['fromAddress', 'notifications.smtpFrom'],
          ['username', 'notifications.smtpUser'],
          ['password', 'notifications.smtpPassword'],
        ] as const
      ).map(([key, label]) => (
        <Field key={key}>
          <FieldLabel htmlFor={`smtp-${key}`}>{t(label)}</FieldLabel>
          <Input
            id={`smtp-${key}`}
            type={key === 'password' ? 'password' : 'text'}
            autoComplete="off"
            required={key === 'host' || key === 'fromAddress'}
            value={form[key]}
            onChange={(event) => setForm({ ...form, [key]: event.target.value })}
          />
        </Field>
      ))}
    </>
  );
}
function SmtpConnectionFields({ form, setForm }: FieldsProps) {
  return (
    <>
      {' '}
      <Field>
        <FieldLabel htmlFor="smtp-port">{t('notifications.smtpPort')}</FieldLabel>
        <Input
          id="smtp-port"
          type="number"
          min={1}
          max={65535}
          required
          value={form.port}
          onChange={(event) => setForm({ ...form, port: Number(event.target.value) })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="smtp-tls">{t('notifications.smtpTls')}</FieldLabel>
        <FormSelect
          id="smtp-tls"
          value={form.tlsMode}
          onChange={(event) =>
            setForm({
              ...form,
              tlsMode: event.target.value === 'implicit' ? 'implicit' : 'starttls',
            })
          }
        >
          <FormSelectOption value="starttls">STARTTLS</FormSelectOption>
          <FormSelectOption value="implicit">TLS</FormSelectOption>
        </FormSelect>
      </Field>
      <Field orientation="horizontal">
        <FieldLabel htmlFor="smtp-private" className="min-h-11">
          <Checkbox
            id="smtp-private"
            checked={form.allowPrivate}
            onCheckedChange={(value) => setForm({ ...form, allowPrivate: value === true })}
          />
          {t('notifications.smtpPrivate')}
        </FieldLabel>
      </Field>
    </>
  );
}

function SmtpTestForm({
  recipient,
  setRecipient,
  busy,
  submit,
}: Pick<ReturnType<typeof useSmtpSettings>, 'recipient' | 'setRecipient' | 'busy' | 'submit'>) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(true);
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="smtp-recipient">{t('notifications.smtpRecipient')}</FieldLabel>
          <Input
            id="smtp-recipient"
            required
            type="email"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
          />
        </Field>
        <div>
          <Button type="submit" variant="outline" disabled={busy}>
            {t('notifications.smtpTest')}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

export function SmtpSettings() {
  const { form, setForm, recipient, setRecipient, busy, error, submit } = useSmtpSettings();
  if (error) return <p role="alert">{t('notifications.error')}</p>;
  if (!form) return <SectionSkeleton label={t('notifications.loading')} />;
  return (
    <section aria-labelledby="smtp-title" className="flex flex-col gap-4">
      <h3 id="smtp-title" className="font-medium">
        {t('notifications.smtpServer')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('notifications.smtpHint')}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(false);
        }}
      >
        <FieldGroup>
          <SmtpAddressFields form={form} setForm={setForm} />
          <SmtpConnectionFields form={form} setForm={setForm} />
          <div>
            <Button disabled={busy} type="submit">
              {busy && <Spinner data-icon="inline-start" />}
              {t('notifications.smtpSave')}
            </Button>
          </div>
        </FieldGroup>
      </form>
      <SmtpTestForm recipient={recipient} setRecipient={setRecipient} busy={busy} submit={submit} />
    </section>
  );
}

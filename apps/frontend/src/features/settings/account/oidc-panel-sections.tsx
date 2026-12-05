import { useState, type FormEvent, type ReactNode } from 'react';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Spinner } from '@homora/ui/spinner';
import { Switch } from '@homora/ui/switch';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { OidcAddress } from '@/features/settings/account/oidc-uri';
import { oidcFailed, type OidcAccount, type OidcActions, type OidcRefusal } from './use-oidc';
import { formatDateTime, t } from '@/i18n';

const PROBLEMS = {
  unreachable: 'account.oidcProblemUnreachable',
  issuer: 'account.oidcProblemIssuer',
  endpoints: 'account.oidcProblemEndpoints',
  signing: 'account.oidcProblemSigning',
} as const;

type ConfirmActionProps = {
  description: string;
  label: string;
  destructive?: boolean;
  onConfirm: (password: string) => Promise<true | OidcRefusal>;
  onClose: () => void;
};

/** Cancel, and the action itself with a spinner while it runs. */
function ConfirmButtons({
  label,
  destructive,
  busy,
  onClose,
}: Pick<ConfirmActionProps, 'label' | 'onClose'> & { destructive: boolean; busy: boolean }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" onClick={onClose}>
        {t('account.oidcCancel')}
      </Button>
      <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={busy}>
        {busy && <Spinner data-icon="inline-start" />}
        {label}
      </Button>
    </div>
  );
}

/** An action that only needs the password again, asked for where it was chosen. */
export function ConfirmAction({
  description,
  label,
  destructive = false,
  onConfirm,
  onClose,
}: ConfirmActionProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const result = await onConfirm(password);
      if (oidcFailed(result)) return setError(result.error);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      aria-label={label}
      className="rounded-lg border p-4"
    >
      <FieldGroup>
        <p className="text-sm">{description}</p>
        <Field>
          <FieldLabel htmlFor="oidc-action-password">{t('account.currentPassword')}</FieldLabel>
          <PasswordInput
            id="oidc-action-password"
            required
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <FormError>{error}</FormError>
        <ConfirmButtons label={label} destructive={destructive} busy={busy} onClose={onClose} />
      </FieldGroup>
    </form>
  );
}

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Tests the provider again; a failure is reported through `onError`. */
function TestAgainButton({
  onTest,
  onError,
}: {
  onTest: OidcActions['test'];
  onError: (error: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        onError('');
        const result = await onTest();
        if (oidcFailed(result)) onError(result.error);
        setBusy(false);
      }}
    >
      {busy && <Spinner data-icon="inline-start" />}
      {t('account.oidcTestAgain')}
    </Button>
  );
}

/** Whether a sign-in could work now, and why the button is or is not offered. */
export function Health({ account, onTest }: { account: OidcAccount; onTest: OidcActions['test'] }) {
  const [error, setError] = useState('');
  const { status, failure, testedAt } = account.health;
  const visible = account.enabled && status !== 'failing' && account.identity?.current === true;
  return (
    <Section
      title={t('account.oidcProvider')}
      action={<TestAgainButton onTest={onTest} onError={setError} />}
    >
      {failure ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>{t('account.oidcFailing')}</AlertTitle>
          <AlertDescription>{t(PROBLEMS[failure])}</AlertDescription>
        </Alert>
      ) : (
        <p className="flex items-center gap-2 text-sm">
          {status === 'ok' && <CircleCheck aria-hidden="true" className="size-4 text-success" />}
          {t(status === 'ok' ? 'account.oidcWorking' : 'account.oidcNotTested')}
        </p>
      )}
      {testedAt && (
        <p className="text-xs text-muted-foreground">
          {t('account.oidcTestedAt', { date: formatDateTime(testedAt) })}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {t(visible ? 'account.oidcButtonVisible' : 'account.oidcButtonHidden')}
      </p>
      <FormError>{error}</FormError>
    </Section>
  );
}

type BehaviourProps = {
  account: OidcAccount;
  onSave: OidcActions['setPreferences'];
};

/** Automatic redirect and the length of a provider session. */
export function Behaviour({ account, onSave }: BehaviourProps) {
  const [autoRedirect, setAutoRedirect] = useState(account.autoRedirect);
  const [longSession, setLongSession] = useState(account.longSession);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const available =
    account.enabled && account.identity?.current === true && account.health.status !== 'failing';
  const changed = autoRedirect !== account.autoRedirect || longSession !== account.longSession;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const result = await onSave({ password, autoRedirect, longSession });
      if (oidcFailed(result)) return setError(result.error);
      setPassword('');
      toast.success(t('account.oidcSaved'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title={t('account.oidcBehaviour')}>
      <form onSubmit={(event) => void submit(event)} aria-label={t('account.oidcBehaviour')}>
        <FieldGroup>
          <Field orientation="horizontal">
            <div className="flex flex-1 flex-col gap-1">
              <FieldLabel htmlFor="oidc-auto">{t('account.oidcAutoRedirect')}</FieldLabel>
              <FieldDescription>
                {t(
                  available || autoRedirect
                    ? 'account.oidcAutoRedirectHint'
                    : 'account.oidcAutoRedirectBlocked',
                )}
              </FieldDescription>
            </div>
            <Switch
              id="oidc-auto"
              checked={autoRedirect}
              // Turning it off is always possible.
              disabled={!available && !autoRedirect}
              onCheckedChange={setAutoRedirect}
            />
          </Field>
          {autoRedirect && (
            <Field>
              <FieldLabel>{t('account.oidcPasswordAddress')}</FieldLabel>
              <OidcAddress value={`${account.redirectOrigin}/login?local=1`} />
              <FieldDescription>{t('account.oidcPasswordAddressHint')}</FieldDescription>
            </Field>
          )}
          <Field orientation="horizontal">
            <div className="flex flex-1 flex-col gap-1">
              <FieldLabel htmlFor="oidc-long">{t('account.oidcLongSession')}</FieldLabel>
              <FieldDescription>{t('account.oidcLongSessionHint')}</FieldDescription>
            </div>
            <Switch id="oidc-long" checked={longSession} onCheckedChange={setLongSession} />
          </Field>
          {changed && (
            <>
              <Field>
                <FieldLabel htmlFor="oidc-behaviour-password">
                  {t('account.currentPassword')}
                </FieldLabel>
                <PasswordInput
                  id="oidc-behaviour-password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </Field>
              <FormError>{error}</FormError>
              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>
                  {busy && <Spinner data-icon="inline-start" />}
                  {t('account.oidcSaveBehaviour')}
                </Button>
              </div>
            </>
          )}
        </FieldGroup>
      </form>
    </Section>
  );
}

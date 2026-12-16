import { useState, type FormEvent } from 'react';
import { Button } from '@homora/ui/button';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { t } from '@/i18n/index';
import { oidcFailed, type OidcRefusal } from '../use-oidc';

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

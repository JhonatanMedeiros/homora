import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n/index';
import { oidcFailed, type OidcAccount, type OidcActions } from '../use-oidc';

/** The two behaviour switches and saving them, which asks for the password. */
export function useOidcBehaviour(account: OidcAccount, onSave: OidcActions['setPreferences']) {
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

  return {
    autoRedirect,
    setAutoRedirect,
    longSession,
    setLongSession,
    password,
    setPassword,
    error,
    busy,
    available,
    changed,
    submit,
  };
}

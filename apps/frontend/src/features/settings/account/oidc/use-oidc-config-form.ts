import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n/index';
import { oidcFailed, type OidcAccount, type OidcActions } from '../use-oidc';

/**
 * The redirect URL of an issuer before it is saved: the same hash the server derives the provider
 * id from. Null while the issuer is not an HTTPS URL, or where the browser cannot hash.
 */
function useRedirectUri(issuer: string, origin: string) {
  const [result, setResult] = useState<{ issuer: string; uri: string } | null>(null);
  useEffect(() => {
    if (!/^https:\/\/[^/\s?#]+[^\s?#]*$/i.test(issuer) || !globalThis.crypto?.subtle) return;
    let active = true;
    void crypto.subtle.digest('SHA-256', new TextEncoder().encode(issuer)).then((digest) => {
      const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0'));
      if (active)
        setResult({
          issuer,
          uri: `${origin}/api/auth/callback/oidc-${hex.join('').slice(0, 16)}`,
        });
      return null;
    });
    return () => {
      active = false;
    };
  }, [issuer, origin]);
  return result?.issuer === issuer ? result.uri : null;
}

/** The provider fields being edited, and saving them, with the confirmation an issuer change needs. */
export function useOidcConfigForm({
  account,
  fromDraft,
  onSave,
  onSaved,
}: {
  account: OidcAccount;
  fromDraft: boolean;
  onSave: OidcActions['save'];
  onSaved: () => void;
}) {
  const draft = fromDraft ? account.draft : null;
  const initial = draft ?? account.provider;
  const [issuer, setIssuer] = useState(initial?.issuer ?? '');
  const [clientId, setClientId] = useState(initial?.clientId ?? '');
  const [clientSecret, setClientSecret] = useState('');
  const [name, setName] = useState(initial?.name ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  /** The issuer the person must confirm, because the linked identity would be removed. */
  const [confirming, setConfirming] = useState<string | null>(null);
  const trimmed = issuer.trim();
  // The server only reuses a secret saved here, and only for the same issuer.
  const secretKept =
    (draft?.hasSecret === true && draft.issuer === trimmed) ||
    (account.source === 'saved' && account.provider?.issuer === trimmed);
  const complete = clientId.trim() !== '' && (clientSecret !== '' || secretKept);
  const typedUri = useRedirectUri(trimmed, account.redirectOrigin);
  const redirectUri =
    typedUri ??
    (account.provider?.issuer === trimmed ? account.redirectUri : null) ??
    (account.draft?.issuer === trimmed ? account.draft.redirectUri : null);
  const mustConfirm = confirming === trimmed;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const result = await onSave({
        password,
        issuer: trimmed,
        clientId: clientId.trim(),
        ...(clientSecret ? { clientSecret } : {}),
        ...(name.trim() ? { name: name.trim() } : {}),
        ...(mustConfirm ? { confirmIssuerChange: true } : {}),
        ...(draft ? { fromDraft: true } : {}),
      });
      if (oidcFailed(result)) {
        if (result.code === 'oidc-confirm-issuer') return setConfirming(trimmed);
        return setError(result.error);
      }
      setPassword('');
      toast.success(t(complete ? 'account.oidcSaved' : 'account.oidcDraftSaved'));
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return {
    issuer,
    setIssuer,
    clientId,
    setClientId,
    clientSecret,
    setClientSecret,
    name,
    setName,
    password,
    setPassword,
    error,
    busy,
    secretKept,
    complete,
    redirectUri,
    mustConfirm,
    submit,
  };
}

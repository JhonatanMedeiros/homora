import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { AuthStatus, Credentials } from '@/features/shell/auth/use-auth';
import { passkeyAvailability } from '@/features/settings/account/use-passkeys';

export type Props = {
  status: AuthStatus | null;
  error: string;
  /** Shown above the form, for example when the session ended. */
  notice?: string;
  /** The password was accepted and the second step is pending. */
  challenge?: boolean;
  onSubmit: (credentials: Credentials) => Promise<boolean>;
  /** Signs in with a passkey; `rememberMe` is the form's "keep me signed in" choice. */
  onPasskey?: (rememberMe: boolean) => Promise<boolean>;
  /** Sends the browser to the OIDC provider; the page leaves when it succeeds. */
  onOidc?: (rememberMe: boolean) => Promise<boolean>;
  /** The provider is being opened by itself; holds its label. */
  redirecting?: string | null;
  onVerify?: (code: string, recovery: boolean) => Promise<boolean>;
  onCancelChallenge?: () => void;
  onRetry?: () => void;
};

/** Admin account setup and sign in. */

/** The state and actions of AuthPage. */
export function useAuthPage({
  status,
  error,
  notice,
  challenge = false,
  onSubmit,
  onPasskey,
  onOidc,
  redirecting = null,
  onVerify,
  onCancelChallenge,
  onRetry,
}: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const creating = status ? !status.configured : false;
  const showMismatch = creating && confirmation !== password && (confirmTouched || mismatch);
  const passkey = status?.configured ? passkeyAvailability(status.passkey?.origins) : null;
  const oidc =
    status?.configured && status.oidc?.enabled && status.oidc.linked ? status.oidc : null;

  // Going Back from the provider may restore this page as it was left, still busy.
  useEffect(() => {
    const restored = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      pending.current = false;
      setBusy(false);
    };
    window.addEventListener('pageshow', restored);
    return () => window.removeEventListener('pageshow', restored);
  }, []);

  async function startPasskey() {
    if (pending.current || !onPasskey) return;
    pending.current = true;
    setBusy(true);
    try {
      await onPasskey(rememberMe);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function startOidc() {
    if (pending.current || !onOidc) return;
    pending.current = true;
    setBusy(true);
    try {
      // On success the browser leaves for the provider, so the page stays busy until it does.
      if (!(await onOidc(rememberMe))) setBusy(false);
    } finally {
      pending.current = false;
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending.current) return;
    const signingUp = !status?.configured;
    setMismatch(signingUp && password !== confirmation);
    if (signingUp && password !== confirmation) return;
    pending.current = true;
    setBusy(true);
    try {
      if (await onSubmit({ name: name.trim(), email: email.trim(), password, rememberMe })) {
        setPassword('');
        setConfirmation('');
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return {
    status,
    error,
    notice,
    challenge,
    onSubmit,
    onPasskey,
    onOidc,
    redirecting,
    onVerify,
    onCancelChallenge,
    onRetry,
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    confirmation,
    setConfirmation,
    setConfirmTouched,
    rememberMe,
    setRememberMe,
    busy,
    showMismatch,
    passkey,
    oidc,
    startPasskey,
    startOidc,
    submit,
  };
}

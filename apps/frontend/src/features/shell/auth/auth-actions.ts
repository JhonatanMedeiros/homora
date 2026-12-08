import { clearDraft } from '@/features/catalog/service-draft';
import { failed, signInWithPasskey } from '@/features/settings/account/use-passkeys';
import { anyAnswer, authRequest } from '@/lib/auth-request';
import { SIGNED_OUT_KEY, stored } from './auth-redirect';

/** Signs in with a passkey; the message says why it did not work, or is null when it did. */
export async function passkeySignIn(rememberMe: boolean): Promise<string | null> {
  const result = await signInWithPasskey(rememberMe);
  return failed(result) ? result.error : null;
}

/** Ends the session. A deliberate sign-out leaves nothing typed behind. */
export async function endSession(): Promise<boolean> {
  clearDraft();
  try {
    const signedOut = await authRequest('sign-out', anyAnswer, {});
    if (!signedOut.ok) return false;
    stored(() => localStorage.setItem(SIGNED_OUT_KEY, '1'));
    return true;
  } catch {
    return false;
  }
}

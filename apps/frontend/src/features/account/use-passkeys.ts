import { z } from 'zod';
import { account } from '@homora/contracts';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { apiError, t, type MessageKey } from '@/i18n';
import { authRequest, type AuthAnswer } from '@/lib/auth-request';
import { useApiQuery } from '@/lib/server-state';

const passkeySchema = z.looseObject({
  id: z.string(),
  name: z.string().nullable(),
  createdAt: z.string().nullable(),
  deviceType: z.string().nullable(),
  backedUp: z.boolean(),
  transports: z.array(z.string()),
});
export type Passkey = z.infer<typeof passkeySchema>;
// The browser's WebAuthn library checks the options it is handed.
const isObject = (value: unknown) => typeof value === 'object' && value !== null;
const signInOptions = z.custom<PublicKeyCredentialRequestOptionsJSON>(isObject);
const registerOptions = z.custom<PublicKeyCredentialCreationOptionsJSON>(isObject);

type Failure = { error: string };
export const failed = (result: unknown): result is Failure =>
  typeof result === 'object' && result !== null && 'error' in result;

export type PasskeyAvailability = 'available' | 'no-browser' | 'wrong-origin';

/**
 * Passkeys need WebAuthn and the exact origin the server was configured for (a secure context:
 * HTTPS or localhost). `origins` comes from the server; without it the answer is unknown, so the
 * feature stays hidden rather than failing later.
 */
export function passkeyAvailability(
  origins: readonly string[] | undefined,
  current: string = window.location.origin,
): PasskeyAvailability {
  if (!browserSupportsWebAuthn()) return 'no-browser';
  return origins?.includes(current) ? 'available' : 'wrong-origin';
}

/** What went wrong in the browser's passkey prompt, in words the person can act on. */
function ceremonyError(error: unknown, fallback: MessageKey, cancelled: MessageKey): Failure {
  const { name, code } = (error ?? {}) as { name?: string; code?: string };
  if (code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED')
    return { error: t('account.passkeyDuplicate') };
  // Dismissing the prompt, a timeout and "no passkey on this device" all surface as these.
  if (name === 'NotAllowedError' || name === 'AbortError' || code === 'ERROR_CEREMONY_ABORTED')
    return { error: t(cancelled) };
  return { error: t(fallback) };
}

const failure = (answer: AuthAnswer<unknown>, fallback: MessageKey): Failure => ({
  error: apiError(answer.ok ? null : answer.body, t(fallback)),
});

/** Signs in with a passkey; the session cookie is set by the response. */
export async function signInWithPasskey(rememberMe: boolean): Promise<true | Failure> {
  const options = await authRequest('passkey/generate-authenticate-options', signInOptions);
  if (!options.ok) return failure(options, 'auth.passkeyFailed');
  let assertion;
  try {
    assertion = await startAuthentication({ optionsJSON: options.data });
  } catch (error) {
    return ceremonyError(error, 'auth.passkeyFailed', 'auth.passkeyCancelled');
  }
  const signedIn = await authRequest('passkey/verify-authentication', z.unknown(), {
    response: assertion,
    rememberMe,
  });
  return signedIn.ok ? true : failure(signedIn, 'auth.passkeyFailed');
}

/** Calls for the passkey settings; adding and removing ask for the password again. */
export function usePasskeys() {
  return {
    async list(): Promise<Passkey[] | Failure> {
      const answer = await authRequest('passkey/list-user-passkeys', z.array(passkeySchema));
      return answer.ok ? answer.data : failure(answer, 'account.passkeyLoadFailed');
    },
    async add(password: string, name: string): Promise<Passkey | Failure> {
      const started = await authRequest('passkey/generate-register-options', registerOptions, {
        password,
      });
      if (!started.ok) return failure(started, 'account.passkeyFailed');
      let credential;
      try {
        credential = await startRegistration({ optionsJSON: started.data });
      } catch (error) {
        return ceremonyError(error, 'account.passkeyUnavailable', 'account.passkeyCancelled');
      }
      const saved = await authRequest('passkey/verify-registration', passkeySchema, {
        response: credential,
        ...(name ? { name } : {}),
      });
      return saved.ok ? saved.data : failure(saved, 'account.passkeyFailed');
    },
    async rename(id: string, name: string): Promise<Passkey | Failure> {
      const saved = await authRequest('passkey/update-passkey', passkeySchema, { id, name });
      return saved.ok ? saved.data : failure(saved, 'account.passkeyFailed');
    },
    async remove(id: string, password: string): Promise<object> {
      const removed = await authRequest('passkey/delete-passkey', z.unknown(), { id, password });
      return removed.ok ? {} : failure(removed, 'account.passkeyFailed');
    },
  };
}

/** Origins where the server accepts passkeys, or `undefined` until they are known. */
export function usePasskeyOrigins() {
  const { data, isError } = useApiQuery(account.status);
  return isError ? [] : data && (data.passkey?.origins ?? []);
}

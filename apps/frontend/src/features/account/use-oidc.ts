import { useCallback } from 'react';
import {
  oidc,
  oidcSettings,
  type OidcAccount,
  type OidcDraft,
  type OidcIdentity,
  type OidcProblem,
} from '@homora/contracts';
import { t, type MessageKey } from '@/i18n';
import { ApiError, api, apiErrorText } from '@/lib/api-client';
import { invalidate, setApiData, useApiQuery } from '@/lib/server-state';

/** Leaving for the provider; a seam so tests can observe it without navigating. */
export const navigation = {
  go: (url: string) => window.location.assign(url),
};

type Failure = { error: string };
export const oidcFailed = (result: unknown): result is Failure =>
  typeof result === 'object' && result !== null && 'error' in result;

export type { OidcAccount, OidcDraft, OidcIdentity, OidcProblem };

export type OidcProviderInput = {
  password: string;
  issuer: string;
  clientId: string;
  clientSecret?: string;
  name?: string;
  confirmIssuerChange?: boolean;
  fromDraft?: boolean;
};

/** What the provider's redirect left in the address: a linked identity or a reason it failed. */
export type OidcReturn = { linked: true } | { reason: 'denied' | 'failed'; linking: boolean };

let taken: OidcReturn | null | undefined;

/** Forgets what was read, for tests that start the app more than once. */
export function resetOidcReturn() {
  taken = undefined;
}

/**
 * Reads `?oidc=linked` or `?error=denied|failed` once (the gateway reduces whatever the provider
 * said to these words) and removes it from the address bar so a reload never repeats it.
 */
export function takeOidcReturn(): OidcReturn | null {
  if (taken !== undefined) return taken;
  const params = new URLSearchParams(window.location.search);
  const error = params.get('error');
  taken =
    params.get('oidc') === 'linked'
      ? { linked: true }
      : error === 'denied' || error === 'failed'
        ? // The gateway returns a failed link to the Account page and a failed sign-in elsewhere.
          { reason: error, linking: window.location.pathname === '/account' }
        : null;
  if (taken) {
    params.delete('oidc');
    params.delete('error');
    const search = params.toString();
    const { pathname, hash } = window.location;
    window.history.replaceState(
      window.history.state,
      '',
      `${pathname}${search ? `?${search}` : ''}${hash}`,
    );
  }
  return taken;
}

/** What to tell the person about a failed return from the provider. */
export function oidcReturnMessage({ reason, linking }: Extract<OidcReturn, { reason: string }>) {
  if (linking) return t(reason === 'denied' ? 'account.oidcLinkDenied' : 'account.oidcLinkRefused');
  return t(reason === 'denied' ? 'auth.oidcDenied' : 'auth.oidcFailed');
}

/** Leaves for the provider's page; the attempt continues when it redirects back. */
async function start(request: Promise<{ url: string }>, fallback: MessageKey) {
  try {
    navigation.go((await request).url);
    return true as const;
  } catch (error) {
    return { error: apiErrorText(error, t(fallback)) };
  }
}

/**
 * Sends the browser to the provider to sign in. `auto` is the redirect nobody asked for: the
 * server then checks that the provider answers and applies its own session length.
 */
export async function signInWithOidc(options: { rememberMe?: boolean; auto?: boolean } = {}) {
  return start(api.request(oidc.login, { body: options }), 'auth.oidcFailed');
}

/** A refusal, with the server's code so that a confirmation can be asked for. */
export type OidcRefusal = { error: string; code?: string };

/** The sign-in provider of the signed-in account, its identity link and the changes to both. */
export function useOidcAccount() {
  const query = useApiQuery(oidcSettings.read);
  const load = useCallback(() => invalidate(oidcSettings.read), []);

  /** A change that answers with the new state of the provider. */
  const change = useCallback(async (request: Promise<OidcAccount>): Promise<true | OidcRefusal> => {
    try {
      const next = await request;
      setApiData(oidcSettings.read, undefined, () => next);
      return true;
    } catch (error) {
      return {
        error: apiErrorText(error, t('account.oidcSaveFailed')),
        code: error instanceof ApiError ? error.code : undefined,
      };
    }
  }, []);

  return {
    account: query.data ?? null,
    loadFailed: query.isError,
    reload: load,
    /** Asks the provider to confirm the identity; the page leaves on success. */
    link: async (password: string) =>
      start(api.request(oidc.link, { body: { password } }), 'account.oidcLinkFailed'),
    async unlink(password: string): Promise<true | Failure> {
      try {
        await api.request(oidcSettings.unlink, { body: { password } });
      } catch (error) {
        return { error: apiErrorText(error, t('account.oidcUnlinkFailed')) };
      }
      await load();
      return true;
    },
    /** Saves the provider, or a draft while the client ID or secret is missing. */
    save: (input: OidcProviderInput) => change(api.request(oidcSettings.save, { body: input })),
    setPreferences: (input: {
      password: string;
      disabled?: boolean;
      autoRedirect?: boolean;
      longSession?: boolean;
    }) => change(api.request(oidcSettings.preferences, { body: input })),
    discardDraft: (password: string) =>
      change(api.request(oidcSettings.discardDraft, { body: { password } })),
    remove: (password: string) => change(api.request(oidcSettings.remove, { body: { password } })),
    test: () => change(api.request(oidcSettings.test)),
  };
}
export type OidcActions = ReturnType<typeof useOidcAccount>;

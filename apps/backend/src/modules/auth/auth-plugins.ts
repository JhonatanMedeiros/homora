import { passkey } from '@better-auth/passkey';
import { genericOAuth } from 'better-auth/plugins/generic-oauth';
import { twoFactor } from 'better-auth/plugins/two-factor';
import { oidcProviderId, type OidcConfig } from './oidc-config.js';
import { oidcDiscoveryUrl } from './oidc-probe.js';
import type { PasskeyConfig } from './passkey-config.js';

/** Seconds the password step stays valid while the authenticator code is typed. */
const TWO_FACTOR_CHALLENGE_SECONDS = 5 * 60;

/** Discoverable passkeys, bound to the configured relying party. */
export function passkeyPlugin(passkeyConfig: PasskeyConfig) {
  return passkey({
    rpID: passkeyConfig.rpId,
    rpName: 'Homora',
    // Explicit server-side origins: the request (Host, Origin, X-Forwarded-*) never picks them.
    origin: passkeyConfig.origins,
    // Discoverable credentials with biometrics or PIN: the passkey alone is possession plus
    // user verification, so the sign-in is complete without a password.
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
}

/** The optional single OIDC provider. */
export function oidcPlugin(oidcConfig?: OidcConfig) {
  // Without a configured provider the plugin has nothing to register and adds no route use.
  return genericOAuth({
    config: oidcConfig
      ? [
          {
            providerId: oidcProviderId(oidcConfig.issuer),
            discoveryUrl: oidcDiscoveryUrl(oidcConfig.issuer),
            clientId: oidcConfig.clientId,
            clientSecret: oidcConfig.clientSecret,
            // The e-mail claim is only asked for because the library requires one; it never
            // decides who may sign in (implicit linking is off, below).
            scopes: ['openid', 'email', 'profile'],
            pkce: true,
            requireIdTokenVerification: true,
            // No userinfo requests: without them a token response lacking an ID token cannot
            // sign in on unverified userinfo claims. The ID token must carry `sub` and `email`.
            userInfoUrl: '',
            // Only a linked identity opens the account; the provider can never create one.
            disableSignUp: true,
            disableImplicitSignUp: true,
            overrideUserInfo: false,
          },
        ]
      : [],
  });
}

/** Authenticator-app second step. */
export function twoFactorPlugin() {
  return twoFactor({
    issuer: 'Homora',
    twoFactorCookieMaxAge: TWO_FACTOR_CHALLENGE_SECONDS,
    // Authenticator app only: no e-mail/SMS codes (`otpOptions` is left unset) and no
    // trusted-device cookie (the routes drop `trustDevice`).
    backupCodeOptions: { storeBackupCodes: 'encrypted', amount: 10, length: 10 },
    // Ten wrong codes in a row lock the second step for 15 minutes.
    accountLockout: { enabled: true, maxFailedAttempts: 10, durationSeconds: 15 * 60 },
  });
}

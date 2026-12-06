// Public interface of the auth module; other modules import only from here.
export {
  SIGN_IN_MAX_ATTEMPTS,
  SIGN_IN_WINDOW_SECONDS,
  createRateLimitStorage,
} from './auth-rate-limit.js';
export {
  AUTH_BASE_PATH,
  AccountExistsError,
  CLIENT_IP_HEADER,
  EmailUnchangedError,
  InvalidPasswordError,
  OIDC_CALLBACK_PREFIX,
  REMEMBER_ME_HEADER,
  RateLimitedError,
  SessionNotFoundError,
  createAuth,
} from './auth.js';
export { loadSessionSecret } from './auth-session-secret.js';
export { describeUserAgent } from './client-info.js';
export {
  type OidcConfig,
  OidcFieldError,
  oidcProviderId,
  oidcProviderName,
  parseOidcConfig,
  resolveOidcRedirectOrigin,
  validateOidcClientId,
  validateOidcClientSecret,
  validateOidcIssuer,
  validateOidcName,
} from './oidc-config.js';
export { type OidcManager, OidcUnreadableError, createOidcManager } from './oidc-manager.js';
export { parsePasskeyRpId, resolvePasskeyConfig } from './passkey-config.js';
export {
  auditQuerySchema,
  changeEmailSchema,
  changePasswordSchema,
  profileSchema,
  setupSchema,
} from '@homora/contracts';
export {
  PASSKEY_PATHS,
  PASSKEY_ROUTES,
  PUBLIC_PASSKEY_PATHS,
  asBrowserSessionCookie,
  parsePasskeyBody,
  passkeyErrorBody,
  publicPasskey,
} from './passkey-gateway.js';
export {
  TWO_FACTOR_PATHS,
  TWO_FACTOR_ROUTES,
  sanitizeTwoFactorBody,
  sessionCookieOf,
  twoFactorErrorBody,
} from './two-factor-gateway.js';
export { registerAuthRoutes } from './auth.routes.js';
export { registerOidcRoutes } from './oidc.routes.js';
export { registerOidcSettingsRoutes } from './oidc-settings.routes.js';
export { registerAccountRoutes } from './account.routes.js';
export { registerAuthModule } from './auth.module.js';
export { createSessionAuditor, type SessionAuditor } from './session-audit.js';

import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { registerAccountRoutes } from './account.routes.js';
import type { createAuth } from './auth.js';
import { registerAuthRoutes } from './auth.routes.js';
import { createOidcManager } from './oidc-manager.js';
import { registerOidcRoutes } from './oidc.routes.js';
import { registerOidcSettingsRoutes } from './oidc-settings.routes.js';

type OidcOptions = Parameters<typeof createOidcManager>[0];

export type AuthModuleDependencies = {
  auth: ReturnType<typeof createAuth>;
  audit: AuditLog;
  webPort: number;
  sqlite: OidcOptions['sqlite'];
  vault: OidcOptions['vault'];
  log: OidcOptions['log'];
  /** The OIDC provider defined by the environment, if any (ADR 0032). */
  oidc?: OidcOptions['environment'];
  oidcRedirectOrigin?: string;
  oidcAllowLoopbackHttp?: boolean;
};

/** Sign-in, passkeys, two-factor, OIDC and the account page. */
export function registerAuthModule(app: FastifyInstance, deps: AuthModuleDependencies) {
  const { auth, audit, webPort } = deps;
  const allowLoopbackHttp = deps.oidcAllowLoopbackHttp === true;
  const oidc = createOidcManager({
    sqlite: deps.sqlite,
    vault: deps.vault,
    auth,
    environment: deps.oidc,
    redirectOrigin:
      deps.oidc?.redirectOrigin ?? deps.oidcRedirectOrigin ?? `http://localhost:${webPort}`,
    allowLoopbackHttp,
    log: deps.log,
  });
  // Not awaited: startup never waits for the provider.
  app.addHook('onReady', async () => oidc.testInBackground());
  registerAuthRoutes(app, auth, webPort, audit, oidc);
  // A reset on the command line changes the saved provider under a running server.
  app.addHook('onRequest', async (request) => {
    const path = request.routeOptions.url;
    if (path?.startsWith('/api/auth/') || path?.startsWith('/api/account/oidc')) oidc.sync();
  });
  registerOidcRoutes(app, auth, audit, oidc);
  registerOidcSettingsRoutes(app, auth, audit, oidc, { allowLoopbackHttp });
  registerAccountRoutes(app, auth, audit, deps.sqlite);
}

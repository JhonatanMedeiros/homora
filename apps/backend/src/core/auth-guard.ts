import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ACCESS_POLICIES, type Access } from '@homora/contracts';
import { errorBody } from './http/errors.js';

/** A route was registered without an access policy; the application refuses to start. */
export class MissingAccessPolicyError extends Error {
  constructor(method: string | string[], url: string) {
    super(`Route ${[method].flat().join(',')} ${url} declares no access policy (config.access).`);
    this.name = 'MissingAccessPolicyError';
  }
}

export type AccessGuardOptions = {
  /** Origins allowed to send state-changing requests to browser-facing routes. */
  allowedOrigins: ReadonlySet<string>;
  /** Whether the request carries a valid web session. */
  hasSession: (request: FastifyRequest) => Promise<boolean>;
};

/** Browser-facing policies: a write must come from an allowed origin (CSRF protection). */
const ORIGIN_CHECKED = new Set<Access>(['session', 'auth-flow', 'public']);
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const MACHINE_PATHS = new Set([
  '/docker-push/inventory',
  '/docker-push/state',
  '/docker-push/checks',
]);
const isAccess = (value: unknown): value is Access =>
  typeof value === 'string' && (ACCESS_POLICIES as readonly string[]).includes(value);

/**
 * The policy of a request no route matched, so that a 404 is answered under the same rules as
 * before routes declared their policy: unknown `/api/` paths still need a session.
 */
export function unmatchedAccess(path: string): Access {
  if (path === '/mcp' || path.startsWith('/api/v1/') || MACHINE_PATHS.has(path))
    return 'agent-rest';
  if (path.startsWith('/api/auth/')) return 'auth-flow';
  if (path.startsWith('/api/')) return 'session';
  return 'public';
}

/**
 * Default-deny access control. Every route must declare `config.access`; registering one without
 * it throws, so a forgotten policy stops the application instead of exposing a route. Each request
 * is then checked from the policy of the route that answers it, never from its URL text.
 *
 * Token-based policies (`device`, `agent-rest`, `agent-mcp`, `machine-push`, `heartbeat-push`) verify their token
 * in the route, which knows the scope or source it needs.
 */
export function installAccessGuard(app: FastifyInstance, options: AccessGuardOptions) {
  app.addHook('onRoute', (route) => {
    if (!isAccess(route.config?.access))
      throw new MissingAccessPolicyError(route.method, route.url);
  });
  app.addHook('onRequest', async (request, reply) => {
    const declared = request.routeOptions.config?.access;
    const access = isAccess(declared)
      ? declared
      : unmatchedAccess(request.url.split('?')[0] ?? request.url);
    if (
      ORIGIN_CHECKED.has(access) &&
      !SAFE_METHODS.has(request.method) &&
      !options.allowedOrigins.has(request.headers.origin ?? '')
    )
      return reply.code(403).send(errorBody('origin-not-allowed'));
    if (access === 'session' && !(await options.hasSession(request)))
      return reply.code(401).send(errorBody('auth-required'));
  });
}

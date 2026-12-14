import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { account } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { AuditLog } from '../../core/audit.js';
import {
  EmailUnchangedError,
  InvalidPasswordError,
  RateLimitedError,
  SessionNotFoundError,
  type createAuth,
} from './auth.js';
import { describeUserAgent } from './client-info.js';
import { installationId } from './installation.js';

type Auth = ReturnType<typeof createAuth>;

const signedOut = (reply: FastifyReply) => reply.code(401).send(errorBody('auth-required'));

/** Signed-in administrator's own account: profile, password, sessions, and the activity feed. */
export function registerAccountRoutes(
  app: FastifyInstance,
  auth: Auth,
  audit: AuditLog,
  sqlite: DatabaseSync,
) {
  const actor = async (request: FastifyRequest) => {
    const session = await auth.session(request.headers);
    return session ? `user:${session.userId}` : null;
  };
  const currentProfile = async (request: FastifyRequest, reply: FastifyReply) =>
    (await auth.profile(request.headers)) ?? signedOut(reply);

  registerRoute(app, account.profile, ({ request, reply }) => currentProfile(request, reply));
  registerRoute(app, account.identity, async ({ request, reply }) => {
    const session = await auth.session(request.headers);
    if (!session) return signedOut(reply);
    return { installationId: installationId(sqlite), accountId: session.userId };
  });
  registerRoute(app, account.setProfile, async ({ body, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    await auth.updateName(request.headers, body.name);
    audit.record({ actor: who, action: 'profile-update', result: 'ok', ipAddress: request.ip });
    return currentProfile(request, reply);
  });
  registerRoute(app, account.setEmail, async ({ body, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    try {
      await auth.changeEmail(request.headers, body);
    } catch (error) {
      if (error instanceof RateLimitedError)
        return reply.code(429).send(errorBody('too-many-attempts'));
      if (error instanceof EmailUnchangedError)
        return reply.code(400).send(errorBody('email-unchanged'));
      if (error instanceof InvalidPasswordError) {
        audit.record({
          actor: who,
          action: 'email-change',
          result: 'failed',
          ipAddress: request.ip,
        });
        return reply.code(400).send(errorBody('invalid-current-password'));
      }
      throw error;
    }
    // The address itself is never written to the log: it is the sign-in name.
    audit.record({ actor: who, action: 'email-change', result: 'ok', ipAddress: request.ip });
    return currentProfile(request, reply);
  });
  registerRoute(app, account.setPassword, async ({ body, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    try {
      await auth.changePassword(request.headers, body);
    } catch (error) {
      if (error instanceof RateLimitedError)
        return reply.code(429).send(errorBody('too-many-attempts'));
      if (error instanceof InvalidPasswordError) {
        audit.record({
          actor: who,
          action: 'password-change',
          result: 'failed',
          ipAddress: request.ip,
        });
        return reply.code(400).send(errorBody('invalid-current-password'));
      }
      return reply.code(400).send(errorBody('invalid-new-password'));
    }
    audit.record({
      actor: who,
      action: 'password-change',
      result: 'ok',
      detail: body.revokeOthers ? 'revoked-others' : null,
      ipAddress: request.ip,
    });
    return { ok: true as const };
  });
  registerSessionRoutes(app, auth, audit, actor);
  registerRoute(app, account.activity, ({ query }) => audit.list(query));
}

function registerSessionRoutes(
  app: FastifyInstance,
  auth: Auth,
  audit: AuditLog,
  actor: (request: FastifyRequest) => Promise<string | null>,
) {
  registerRoute(app, account.sessions, async ({ request }) =>
    (await auth.listSessions(request.headers)).map(({ userAgent, ...session }) =>
      Object.assign(session, describeUserAgent(userAgent)),
    ),
  );
  registerRoute(app, account.revokeOtherSessions, async ({ request, reply }) => {
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    await auth.revokeOtherSessions(request.headers);
    audit.record({
      actor: who,
      action: 'sessions-revoke-others',
      result: 'ok',
      ipAddress: request.ip,
    });
    return { ok: true as const };
  });
  registerRoute(app, account.revokeSession, async ({ params, request, reply }) => {
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    try {
      await auth.revokeSession(request.headers, params.id.slice(0, 128));
    } catch (error) {
      if (error instanceof SessionNotFoundError)
        return reply.code(404).send(errorBody('session-not-found'));
      throw error;
    }
    audit.record({ actor: who, action: 'session-revoke', result: 'ok', ipAddress: request.ip });
    return { ok: true as const };
  });
}

import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { phoneReviews as routes } from '@homora/contracts';
import { errorBody, registerRoute, sendSanitizedError } from '../../core/http/index.js';
import { createDeviceReviewStore, createDeviceStore } from '../devices/index.js';
import type { createServiceMonitor } from '../monitoring/index.js';
import type { createProposalService } from './proposals/index.js';
import type { AuditLog } from '../../core/audit.js';

const tokenOf = (request: FastifyRequest) =>
  /^Bearer ([A-Za-z0-9_-]+)$/i.exec(request.headers.authorization ?? '')?.[1] ?? '';
const failed = (error: unknown, reply: FastifyReply) => {
  const message = error instanceof Error ? error.message : '';
  if (message === 'Credential unavailable') return reply.code(401).send(errorBody('auth-required'));
  return reply
    .code(409)
    .send(
      errorBody(
        message === 'Configuration has changed' ? 'config-changed' : 'proposal-unavailable',
      ),
    );
};

export function registerPhoneReviewRoutes(
  app: FastifyInstance,
  sqlite: DatabaseSync,
  proposals: ReturnType<typeof createProposalService>,
  monitor: ReturnType<typeof createServiceMonitor>,
  audit: AuditLog,
) {
  const credentials = createDeviceReviewStore(sqlite);
  const devices = createDeviceStore(sqlite);
  const authenticate = (request: FastifyRequest) => credentials.authenticate(tokenOf(request));
  const requireReview = async (request: FastifyRequest, reply: FastifyReply) => {
    const id = authenticate(request);
    if (!id) return reply.code(401).send(errorBody('auth-required'));
    request.deviceId = id;
  };
  registerRoute(app, routes.capabilities, ({ reply }) => {
    reply.header('Cache-Control', 'no-store');
    return { version: 1 as const };
  });
  void app.register(async (scope) => {
    await scope.register(rateLimit, { max: 120, timeWindow: '1 minute' });
    scope.setErrorHandler((error, request, reply) => {
      if ((error as { statusCode?: number }).statusCode === 429)
        return reply.code(429).header('Retry-After', '60').send(errorBody('too-many-requests'));
      return sendSanitizedError(error, request, reply);
    });
    const options = { preHandler: requireReview };
    registerRoute(
      scope,
      routes.revokeSelf,
      ({ request, reply }) => {
        sqlite.exec('BEGIN IMMEDIATE');
        try {
          const id = authenticate(request);
          if (!id || !credentials.revoke(id)) {
            sqlite.exec('ROLLBACK');
            return reply.code(401).send(errorBody('auth-required'));
          }
          audit.record({
            actor: `device:${id}`,
            action: 'device-review-revoke',
            result: 'ok',
            detail: id,
            ipAddress: request.ip,
          });
          sqlite.exec('COMMIT');
          return reply.code(204).send();
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
      options,
    );
    registerRoute(
      scope,
      routes.bind,
      ({ body, request, reply }) => {
        sqlite.exec('BEGIN IMMEDIATE');
        try {
          const reviewId = authenticate(request);
          const deviceId = devices.authenticate(body.readToken);
          if (!reviewId || !deviceId || !credentials.belongsTo(reviewId, deviceId)) {
            sqlite.exec('ROLLBACK');
            return reply.code(401).send(errorBody('auth-required'));
          }
          sqlite.exec('COMMIT');
          reply.header('Cache-Control', 'no-store');
          return { ok: true as const };
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
      options,
    );
    registerRoute(
      scope,
      routes.list,
      ({ query, request, reply }) => {
        try {
          reply.header('Cache-Control', 'no-store');
          return proposals.phonePendingAs(query.after, () => Boolean(authenticate(request)));
        } catch (error) {
          return failed(error, reply);
        }
      },
      options,
    );
    registerRoute(
      scope,
      routes.detail,
      ({ params, request, reply }) => {
        try {
          reply.header('Cache-Control', 'no-store');
          return proposals.phoneReviewAs(params.id, () => Boolean(authenticate(request)));
        } catch (error) {
          return failed(error, reply);
        }
      },
      options,
    );
    registerRoute(
      scope,
      routes.state,
      ({ params, request, reply }) => {
        try {
          reply.header('Cache-Control', 'no-store');
          return {
            state: proposals.phonePendingStateAs(params.id, () => Boolean(authenticate(request))),
          };
        } catch (error) {
          return failed(error, reply);
        }
      },
      options,
    );
    registerRoute(
      scope,
      routes.decide,
      ({ params, body, request, reply }) => {
        try {
          const id = request.deviceId;
          const state = proposals.decidePhone(
            params.id,
            body.approve,
            `device:${id}`,
            body.version,
            () => authenticate(request) === id,
          );
          if (state !== 'approved' && state !== 'rejected')
            throw new Error('Proposal is unavailable');
          if (state === 'approved') void monitor.invalidate();
          reply.header('Cache-Control', 'no-store');
          return { state };
        } catch (error) {
          return failed(error, reply);
        }
      },
      options,
    );
  });
}

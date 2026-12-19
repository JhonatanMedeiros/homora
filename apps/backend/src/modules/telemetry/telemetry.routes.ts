import type { FastifyInstance } from 'fastify';
import { telemetry as routes } from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import type { Telemetry } from './telemetry.js';

declare module 'fastify' {
  interface FastifyRequest {
    failure?: Error;
  }
}

export function registerTelemetryModule(app: FastifyInstance, telemetry: Telemetry) {
  // The error is known when it is thrown, the status only when the answer is sent: a client's
  // mistake answers 4xx and is not reported.
  app.addHook('onError', async (request, _reply, error) => {
    request.failure = error;
  });
  app.addHook('onResponse', async (request, reply) => {
    if (request.failure && reply.statusCode >= 500)
      telemetry.capture(request.failure, request.routeOptions.url);
  });
  app.addHook('onClose', () => telemetry.flush());

  registerRoute(app, routes.read, () => telemetry.status());
  registerRoute(app, routes.save, ({ body }) => telemetry.setEnabled(body.enabled));
  registerRoute(app, routes.report, ({ body }) => {
    telemetry.captureFromWeb(body);
    return { ok: true as const };
  });
}

import { deviceApi, devices as routes } from '@homora/contracts';
import { errorBody, registerRoute, sendSanitizedError } from '../../core/http/index.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import type {
  DeviceHosts,
  DeviceIncidents,
  DeviceRange,
  DeviceServiceDetail,
  DeviceStatus,
} from '@homora/device-contract';
import type { createAuth } from '../auth/index.js';
import type { AuditLog } from '../../core/audit.js';
import { DeviceLimitError, type createDeviceStore } from './credentials.js';

export const DEVICE_RATE_LIMIT = { max: 120, timeWindow: '1 minute' } as const;

/** What device tokens can read. */
export type DeviceReaders = {
  status: () => Promise<DeviceStatus>;
  hosts: () => Promise<DeviceHosts>;
  /** Null when there is no card with that id. */
  service: (id: number, range: DeviceRange) => DeviceServiceDetail | null;
  incidents: () => DeviceIncidents;
};

export function registerDeviceRoutes(
  app: FastifyInstance,
  devices: ReturnType<typeof createDeviceStore>,
  read: DeviceReaders,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  const requireDevice = async (request: FastifyRequest, reply: FastifyReply) => {
    const token = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const deviceId = token ? devices.authenticate(token) : null;
    if (deviceId === null) return reply.code(401).send(errorBody('auth-required'));
    request.deviceId = deviceId;
  };
  // Authenticated by the device token instead of the web session (see the hook in `app.ts`).
  // Encapsulated so the limiter only ever applies to these routes.
  void app.register(async (scope) => {
    await scope.register(rateLimit, {
      max: DEVICE_RATE_LIMIT.max,
      timeWindow: DEVICE_RATE_LIMIT.timeWindow,
      errorResponseBuilder: () =>
        Object.assign(new Error('Too many requests.'), { statusCode: 429 }),
    });
    scope.setErrorHandler((error, request, reply) => {
      if ((error as { statusCode?: number }).statusCode === 429)
        return reply.code(429).header('Retry-After', '60').send(errorBody('too-many-requests'));
      return sendSanitizedError(error, request, reply);
    });
    const device = { preHandler: requireDevice };
    registerRoute(scope, deviceApi.status, () => read.status(), device);
    registerRoute(scope, deviceApi.hosts, () => read.hosts(), device);
    registerRoute(scope, deviceApi.incidents, () => read.incidents(), device);
    registerRoute(
      scope,
      deviceApi.service,
      ({ params, query, reply }) =>
        read.service(params.id, query.range) ?? reply.code(404).send(errorBody('not-found')),
      device,
    );
  });

  const record = async (
    request: { headers: Record<string, unknown>; ip: string },
    action: 'device-create' | 'device-revoke',
    detail: string,
  ) => {
    const session = await auth.session(request.headers as never);
    audit.record({
      actor: session ? `user:${session.userId}` : 'user:unknown',
      action,
      result: 'ok',
      detail,
      ipAddress: request.ip,
    });
  };

  registerRoute(app, routes.list, () => ({ devices: devices.list() }));
  registerRoute(app, routes.issue, async ({ body, request, reply }) => {
    try {
      const issued = devices.issue(body.name);
      await record(request, 'device-create', issued.name);
      return issued;
    } catch (error) {
      if (error instanceof DeviceLimitError) return reply.code(409).send(errorBody('device-limit'));
      throw error;
    }
  });
  registerRoute(app, routes.revoke, async ({ params, request, reply }) => {
    const device = devices.list().find((item) => item.id === params.id);
    if (!device || !devices.revoke(device.id)) return reply.code(404).send(errorBody('not-found'));
    await record(request, 'device-revoke', device.name);
  });
}

import { DEVICE_ROUTE, SESSION_ROUTE } from '../core/http/route-access.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import {
  DEVICE_HOSTS_PATH,
  DEVICE_INCIDENTS_PATH,
  type DeviceHosts,
  DEVICE_RANGES,
  type DeviceIncidents,
  DEVICE_SERVICE_PATH,
  DEVICE_STATUS_PATH,
  type DeviceRange,
  type DeviceServiceDetail,
  type DeviceStatus,
} from '@homora/device-contract';
import { DEVICE_NAME_MAX } from '@homora/shared';
import type { createAuth } from '../auth/index.js';
import type { AuditLog } from '../audit.js';
import { DeviceLimitError, type createDeviceStore } from '../devices/index.js';
import { errorBody, sendSanitizedError } from '../api-error.js';

export const DEVICE_RATE_LIMIT = { max: 120, timeWindow: '1 minute' } as const;

const createSchema = z.object({ name: z.string().trim().min(1).max(DEVICE_NAME_MAX) }).strict();
const serviceSchema = z.object({
  id: z.coerce.number().int().positive(),
  range: z.enum(DEVICE_RANGES).default('24h'),
});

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
    const requireDevice = async (request: FastifyRequest, reply: FastifyReply) => {
      const token = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(request.headers.authorization ?? '')?.[1];
      if (!token || !devices.authenticate(token))
        return reply.code(401).send(errorBody('auth-required'));
    };
    scope.get(DEVICE_STATUS_PATH, { ...DEVICE_ROUTE, preHandler: requireDevice }, async () =>
      read.status(),
    );
    scope.get(DEVICE_HOSTS_PATH, { ...DEVICE_ROUTE, preHandler: requireDevice }, async () =>
      read.hosts(),
    );
    scope.get(DEVICE_INCIDENTS_PATH, { ...DEVICE_ROUTE, preHandler: requireDevice }, async () =>
      read.incidents(),
    );
    scope.get(
      DEVICE_SERVICE_PATH,
      { ...DEVICE_ROUTE, preHandler: requireDevice },
      async (request, reply) => {
        const parsed = serviceSchema.safeParse({
          ...(request.params as object),
          ...(request.query as object),
        });
        if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
        return (
          read.service(parsed.data.id, parsed.data.range) ??
          reply.code(404).send(errorBody('not-found'))
        );
      },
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

  app.get('/api/devices', SESSION_ROUTE, async () => ({ devices: devices.list() }));

  app.post('/api/devices', SESSION_ROUTE, async (request, reply) => {
    const parsed = createSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
    try {
      const issued = devices.issue(parsed.data.name);
      await record(request, 'device-create', issued.name);
      return reply.code(201).send(issued);
    } catch (error) {
      if (error instanceof DeviceLimitError) return reply.code(409).send(errorBody('device-limit'));
      throw error;
    }
  });

  app.delete<{ Params: { id: string } }>(
    '/api/devices/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const device = devices.list().find((item) => item.id === request.params.id);
      if (!device || !devices.revoke(device.id))
        return reply.code(404).send(errorBody('not-found'));
      await record(request, 'device-revoke', device.name);
      return reply.code(204).send();
    },
  );
}

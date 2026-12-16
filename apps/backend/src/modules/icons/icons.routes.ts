import { createHash } from 'node:crypto';
import { iconLibrary as routes } from '@homora/contracts';
import { ICON_REQUEST_MAX_BYTES } from '@homora/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createAuth } from '../auth/index.js';
import type { IconLibrary, IconRefusal } from './icon-library.js';
import type { IconStore } from './icon-store.js';
import { ArchiveRejected } from './zip-reader.js';

type Auth = ReturnType<typeof createAuth>;

export type IconStorage = { library: IconLibrary; store: IconStore };

const STATUS = {
  'icon-name': 409,
  'icon-limit': 409,
  'icon-in-use': 409,
  'icon-rejected': 422,
  'not-found': 404,
  'invalid-data': 400,
} as const;

const refuse = (reply: FastifyReply, refusal: IconRefusal) =>
  reply.code(STATUS[refusal.reason]).send(errorBody(refusal.reason));

/** A pack that cannot be read is the sender's problem, not the server's. */
async function reading<T>(reply: FastifyReply, work: () => Promise<T>): Promise<T | FastifyReply> {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof ArchiveRejected)) throw error;
    return reply
      .code(error.code === 'icon-batch-too-large' ? 413 : 422)
      .send(errorBody(error.code));
  }
}

const unavailable = (reply: FastifyReply) =>
  reply.code(503).send(errorBody('icon-storage-unavailable'));

export function registerIconRoutes(
  app: FastifyInstance,
  storage: IconStorage | undefined,
  auth: Auth,
  audit: AuditLog,
) {
  async function record(request: FastifyRequest, action: string, detail: string) {
    const session = await auth.session(request.headers);
    audit.record({
      actor: session ? `user:${session.userId}` : 'user:unknown',
      action,
      result: 'ok',
      // Counts and ids, never names or content.
      detail,
      ipAddress: request.ip,
    });
  }

  registerRoute(app, routes.list, () => ({ icons: storage?.library.view() ?? [] }));

  registerRoute(app, routes.image, async ({ params, request, reply }) => {
    const row = storage?.store.get(params.id);
    const data = row && (await storage!.store.read(row.id));
    if (!data) return reply.code(404).send(errorBody('not-found'));
    const etag = `"${createHash('sha256').update(data).digest('base64url')}"`;
    void reply
      .header('ETag', etag)
      .header('Cache-Control', 'private, no-cache')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (request.headers['if-none-match'] === etag) return reply.code(304).send();
    return reply.header('Content-Type', 'image/webp').send(data);
  });

  // Uploads are larger than other bodies, so their scope answers that limit in its own words.
  void app.register(async (scope) => {
    scope.setErrorHandler((error, _request, reply) => {
      if ((error as { statusCode?: number }).statusCode === 413)
        return reply.code(413).send(errorBody('icon-batch-too-large'));
      return reply.send(error);
    });
    const upload = { bodyLimit: ICON_REQUEST_MAX_BYTES };

    registerRoute(
      scope,
      routes.inspect,
      ({ body, reply }) => {
        if (!storage) return unavailable(reply);
        return reading(reply, async () => ({
          candidates: await storage.library.inspect(body.files),
        }));
      },
      upload,
    );

    registerRoute(
      scope,
      routes.add,
      ({ body, request, reply }) => {
        if (!storage) return unavailable(reply);
        return reading(reply, async () => {
          const result = await storage.library.add(body.files, body.choices);
          if (!result.ok) return refuse(reply, result);
          await record(request, 'icons-add', `${body.choices.length} chosen`);
          return { icons: storage.library.view() };
        });
      },
      upload,
    );

    registerRoute(
      scope,
      routes.update,
      ({ params, body, request, reply }) => {
        if (!storage) return unavailable(reply);
        return reading(reply, async () => {
          const result = await storage.library.update(params.id, body);
          if (!result.ok) return refuse(reply, result);
          await record(request, 'icons-update', params.id);
          return { icons: storage.library.view() };
        });
      },
      upload,
    );
  });

  registerRoute(app, routes.remove, async ({ params, body, request, reply }) => {
    if (!storage) return unavailable(reply);
    const result = await storage.library.remove(params.id, body.replacement);
    if (!result.ok) return refuse(reply, result);
    await record(request, 'icons-remove', params.id);
    return { icons: storage.library.view() };
  });
}

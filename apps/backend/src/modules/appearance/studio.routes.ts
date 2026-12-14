import { appearance as routes } from '@homora/contracts';
import { IMAGE_MAX_BYTES, parseAppearanceChanges } from '@homora/shared';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { ERROR_MESSAGES, errorBody, registerRoute } from '../../core/http/index.js';
import type { createAuth } from '../auth/index.js';
import type { AssetStore } from './asset-store.js';
import { ImageRejected, processBackgroundImage } from './background-image.js';
import { acceptImageBytes } from './image-upload.js';
import type { Studio } from './studio.js';

type Auth = ReturnType<typeof createAuth>;

const REFUSALS = {
  stale: [409, 'appearance-stale'],
  asset: [422, 'appearance-asset-missing'],
  'theme-missing': [404, 'theme-missing'],
  'theme-name': [409, 'theme-name'],
  'theme-limit': [409, 'theme-limit'],
  'page-missing': [404, 'page-missing'],
  'wallpaper-in-use': [409, 'wallpaper-in-use'],
} as const;

/** The Theme Studio API. Like the rest of the appearance it has no MCP tool or agent scope. */
export function registerStudioRoutes(
  app: FastifyInstance,
  studio: Studio,
  auth: Auth,
  audit: AuditLog,
  assets?: AssetStore,
) {
  registerRoute(app, routes.studio, () => studio.open());

  registerRoute(app, routes.changes, async ({ body, request, reply }) => {
    const changes = parseAppearanceChanges(body);
    if (!changes) return reply.code(400).send(errorBody('invalid-data'));
    const session = await auth.session(request.headers);
    const result = await studio.apply(changes);
    if (!result.ok) {
      if ('issues' in result)
        return reply.code(422).send({
          code: 'appearance-contrast' as const,
          error: ERROR_MESSAGES['appearance-contrast'],
          issues: result.issues,
        });
      const [status, code] = REFUSALS[result.reason];
      return reply.code(status).send(errorBody(code));
    }
    audit.record({
      actor: session ? `user:${session.userId}` : 'user:unknown',
      action: 'appearance-update',
      result: 'ok',
      // Which parts changed, never the values or names.
      detail: changes.operations.map((operation) => operation.type).join(' '),
      ipAddress: request.ip,
    });
    return studio.view();
  });

  if (assets)
    app.addHook('onReady', async () => {
      await assets.purgeStaged();
    });

  void app.register(async (scope) => {
    acceptImageBytes(scope);
    registerRoute(
      scope,
      routes.stageWallpaper,
      async ({ request, reply }) => {
        if (!assets) return reply.code(503).send(errorBody('image-storage-unavailable'));
        if (!Buffer.isBuffer(request.body))
          return reply.code(415).send(errorBody('image-unsupported'));
        try {
          return { asset: await assets.stage(await processBackgroundImage(request.body)) };
        } catch (error) {
          if (!(error instanceof ImageRejected)) throw error;
          return reply
            .code(error.code === 'image-too-large' ? 413 : 415)
            .send(errorBody(error.code));
        }
      },
      { bodyLimit: IMAGE_MAX_BYTES },
    );
  });
}

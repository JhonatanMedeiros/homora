import { appearance as routes } from '@homora/contracts';
import { ERROR_MESSAGES, registerRoute } from '../../core/http/index.js';
import type { FastifyInstance } from 'fastify';
import { customCssProblem } from '@homora/shared';
import type { createAuth } from '../auth/index.js';
import type { AuditLog } from '../../core/audit.js';
import type { CustomCssStore } from './custom-css.js';

type Auth = ReturnType<typeof createAuth>;

/** Custom CSS administration and the stylesheet itself (same origin, behind the session). */
export function registerCustomCssRoutes(
  app: FastifyInstance,
  customCss: CustomCssStore,
  auth: Auth,
  audit: AuditLog,
) {
  const actor = async (headers: Parameters<Auth['session']>[0]) => {
    const session = await auth.session(headers);
    return session ? `user:${session.userId}` : 'user:unknown';
  };

  registerRoute(app, routes.customCss, () => customCss.get());

  registerRoute(app, routes.setCustomCss, async ({ body, request, reply }) => {
    if (body.css !== undefined) {
      const problem = customCssProblem(body.css);
      if (problem)
        return reply.code(422).send({
          code: 'custom-css-invalid',
          error: ERROR_MESSAGES['custom-css-invalid'],
          problem,
        });
    }
    const before = customCss.get();
    if (body.css !== undefined) customCss.setCss(body.css);
    if (body.enabled !== undefined) customCss.setEnabled(body.enabled);
    const after = customCss.get();
    const who = await actor(request.headers);
    // Events carry sizes and states, never the stylesheet itself.
    if (body.css !== undefined && before.version !== after.version)
      audit.record({
        actor: who,
        action: 'custom-css-update',
        result: 'ok',
        detail: `saved ${after.bytes} bytes`,
        ipAddress: request.ip,
      });
    if (body.enabled !== undefined && before.enabled !== after.enabled)
      audit.record({
        actor: who,
        action: 'custom-css-update',
        result: 'ok',
        detail: after.enabled ? 'enabled' : 'disabled',
        ipAddress: request.ip,
      });
    return after;
  });

  registerRoute(app, routes.customStylesheet, ({ reply }) => {
    const { css, enabled } = customCss.get();
    return reply
      .header('Content-Type', 'text/css; charset=utf-8')
      .header('X-Content-Type-Options', 'nosniff')
      .send(enabled ? css : '');
  });
}

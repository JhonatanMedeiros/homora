import type { FastifyInstance } from 'fastify';
import { pages as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createAuth } from '../auth/index.js';
import type { AuditLog } from '../../core/audit.js';
import type { PageFailure, PagesStore } from './pages.js';

type Auth = ReturnType<typeof createAuth>;

const STATUS: Record<PageFailure, number> = {
  'invalid-page-name': 400,
  'invalid-page-order': 400,
  'page-not-found': 404,
  'page-exists': 409,
  'page-limit': 409,
  'page-last': 409,
  'page-move-required': 409,
};

/** Pages (tabs of the Home): list, add, rename, delete with a move, reorder, and putting a group on one. */
export function registerPageRoutes(
  app: FastifyInstance,
  pages: PagesStore,
  auth: Auth,
  audit: AuditLog,
) {
  const record = async (
    request: { headers: Parameters<Auth['session']>[0]; ip: string },
    detail: string,
  ) => {
    const session = await auth.session(request.headers);
    audit.record({
      actor: session ? `user:${session.userId}` : 'user:unknown',
      action: 'page-update',
      result: 'ok',
      detail,
      ipAddress: request.ip,
    });
  };
  const view = () => {
    const counts = pages.groupCounts();
    return pages.list().map((page) =>
      Object.assign({}, page, {
        groups: counts.get(page.id) ?? 0,
        widgets: pages.widgetCount(page.id),
      }),
    );
  };

  registerRoute(app, routes.list, () => view());
  registerRoute(app, routes.create, async ({ body, request, reply }) => {
    const result = pages.create(body.name);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    await record(request, `created:${result.value.name}`);
    return view();
  });
  registerRoute(app, routes.order, async ({ body, request, reply }) => {
    const result = pages.reorder(body.ids);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    await record(request, 'reordered');
    return view();
  });
  registerRoute(app, routes.rename, async ({ params, body, request, reply }) => {
    const before = pages.find(params.id);
    const result = pages.rename(params.id, body.name);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    if (before && before.name !== result.value.name)
      await record(request, `renamed:${before.name}>${result.value.name}`);
    return view();
  });
  registerRoute(app, routes.remove, async ({ params, query, request, reply }) => {
    const result = pages.remove(params.id, query.moveTo);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    await record(
      request,
      `deleted:${result.value.name} (${result.value.movedGroups} groups moved)`,
    );
    return view();
  });
  registerRoute(app, routes.setGroupPage, async ({ params, body, request, reply }) => {
    const result = pages.setGroupPage(params.id, body.pageId);
    if (!result.ok)
      return reply.code(404).send(
        // oxlint-disable-next-line unicorn/prefer-array-some -- find is the page lookup, not Array#find
        errorBody(pages.find(body.pageId) ? 'group-not-found' : 'page-not-found'),
      );
    await record(request, `group-moved:${result.value.name}>${result.value.page}`);
  });
}

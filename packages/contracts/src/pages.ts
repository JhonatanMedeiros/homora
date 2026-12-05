import { z } from 'zod';
import { MAX_PAGE_WIDGETS, type Page, type StoredSummaryLayout } from '@homora/shared';
import { dto, idParams, listOf, numericId } from './common.js';
import { defineRoute } from './route.js';

/** A page (tab of the Home) with what is on it. */
export type PageView = Page & { groups: number; widgets: number };
/** A widget placed on a page; `config` is null when the saved value cannot be read. */
export type PageWidget = {
  id: number;
  pageId: number;
  type: string;
  name: string;
  config: unknown;
  connectionId: number | null;
  position: number;
  version: number;
  size: 'normal' | 'wide';
};

const positiveId = z.number().int().safe().positive();
const nameBody = z.object({ name: z.string().max(200) }).strict();
const page = { invalidParams: { status: 404, code: 'page-not-found' } } as const;
/** Path parameters that a route checks itself, to keep the order of its answers. */
const rawId = z.strictObject({ id: z.string() });

export const pages = {
  list: defineRoute({
    method: 'GET',
    path: '/api/pages',
    access: 'session',
    response: listOf<PageView>(),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/pages',
    access: 'session',
    body: nameBody,
    invalid: 'invalid-page-name',
    response: listOf<PageView>(),
    status: 201,
  }),
  order: defineRoute({
    method: 'PUT',
    path: '/api/pages/order',
    access: 'session',
    body: z.object({ ids: z.array(positiveId).max(50) }).strict(),
    invalid: 'invalid-page-order',
    response: listOf<PageView>(),
  }),
  rename: defineRoute({
    method: 'PUT',
    path: '/api/pages/:id',
    access: 'session',
    params: idParams,
    ...page,
    body: nameBody,
    invalid: 'invalid-page-name',
    response: listOf<PageView>(),
  }),
  /** Groups on the page move to `moveTo`; the last page cannot be deleted. */
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/pages/:id',
    access: 'session',
    params: idParams,
    ...page,
    query: z.object({ moveTo: numericId.optional() }),
    response: listOf<PageView>(),
  }),
  setGroupPage: defineRoute({
    method: 'PUT',
    path: '/api/groups/:id/page',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'group-not-found' },
    body: z.object({ pageId: positiveId }).strict(),
    response: null,
  }),
};

export const pageWidgets = {
  list: defineRoute({
    method: 'GET',
    path: '/api/page-widgets',
    access: 'session',
    response: listOf<PageWidget>(),
  }),
  /** The body is checked against the widget type's own definition. */
  create: defineRoute({
    method: 'POST',
    path: '/api/page-widgets',
    access: 'session',
    body: z.unknown(),
    response: dto<PageWidget>(),
    status: 201,
  }),
  order: defineRoute({
    method: 'PUT',
    path: '/api/page-widgets/order',
    access: 'session',
    body: z.object({ pageId: positiveId, ids: z.array(positiveId).max(MAX_PAGE_WIDGETS) }).strict(),
    response: listOf<PageWidget>(),
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/page-widgets/:id',
    access: 'session',
    // An unknown id is the store's `widget-not-found`, after the body is checked.
    params: rawId,
    body: z.unknown(),
    response: dto<PageWidget>(),
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/page-widgets/:id',
    access: 'session',
    params: rawId,
    response: null,
  }),
};

export const summaryLayouts = {
  list: defineRoute({
    method: 'GET',
    path: '/api/summary-layouts',
    access: 'session',
    response: listOf<StoredSummaryLayout>(),
  }),
  /** One edit of a page's Summary arrangement, against the revision it was made on. */
  save: defineRoute({
    method: 'PUT',
    path: '/api/pages/:id/summary-layout',
    access: 'session',
    params: idParams,
    invalidParams: { status: 400, code: 'invalid-summary-layout' },
    body: z
      .object({
        revision: z.number().int().safe().min(0),
        desktop: z.unknown(),
        phone: z.unknown(),
        add: z
          .array(z.object({ id: z.number().int() }).passthrough())
          .max(80)
          .optional(),
        remove: z.array(positiveId).max(80).optional(),
      })
      .strict(),
    invalid: 'invalid-summary-layout',
    response: dto<StoredSummaryLayout>(),
  }),
};

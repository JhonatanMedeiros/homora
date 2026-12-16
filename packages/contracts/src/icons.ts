import { z } from 'zod';
import {
  ICON_BATCH_MAX,
  ICON_NAME_MAX,
  ICON_REJECTIONS,
  ICON_REQUEST_MAX_BYTES,
  type IconCandidate,
  type IconView,
} from '@homora/shared';
import { shaped } from './common.js';
import { defineRoute } from './route.js';

const file = z.strictObject({
  name: z.string().max(255),
  data: z.base64().max(ICON_REQUEST_MAX_BYTES),
});
const files = z.array(file).min(1).max(ICON_BATCH_MAX);

const choice = z.strictObject({
  key: z.string().max(20),
  name: z.string().max(ICON_NAME_MAX),
  assignTo: z.number().int().positive().optional(),
});

const iconView = z.object({
  id: z.string(),
  name: z.string(),
  width: z.number(),
  height: z.number(),
  bytes: z.number(),
  tone: z.enum(['dark', 'light', 'neutral']),
  version: z.string(),
  uses: z.array(z.object({ id: z.number(), name: z.string() })),
});

const candidate = z.object({
  key: z.string(),
  name: z.string(),
  status: z.enum(['valid', 'duplicate', 'collision', 'rejected']),
  reason: z.enum(ICON_REJECTIONS).optional(),
  existing: z.object({ id: z.string(), name: z.string() }).optional(),
  preview: z.string().optional(),
});

const list = shaped<{ icons: IconView[] }>()(z.object({ icons: z.array(iconView) }));
const inspection = shaped<{ candidates: IconCandidate[] }>()(
  z.object({ candidates: z.array(candidate) }),
);

const params = z.strictObject({ id: z.string().regex(/^[0-9a-f]{32}$/) });
const missing = { status: 404, code: 'not-found' } as const;
const uploadErrors = [
  'icon-batch-too-large',
  'icon-archive-invalid',
  'icon-storage-unavailable',
] as const;

/** Uploaded icons. They are part of the look of the installation: no agent scope reaches them. */
export const iconLibrary = {
  list: defineRoute({ method: 'GET', path: '/api/icons', access: 'session', response: list }),
  /** Says what each file would become; nothing is kept. */
  inspect: defineRoute({
    method: 'POST',
    path: '/api/icons/inspect',
    access: 'session',
    body: z.strictObject({ files }),
    response: inspection,
    errors: [...uploadErrors],
  }),
  /** Adds the chosen files, all or none. */
  add: defineRoute({
    method: 'POST',
    path: '/api/icons',
    access: 'session',
    body: z.strictObject({ files, choices: z.array(choice).min(1).max(ICON_BATCH_MAX) }),
    response: list,
    errors: [...uploadErrors, 'icon-name', 'icon-limit', 'not-found'],
  }),
  /** A new picture keeps the id, so every card that shows the icon changes with it. */
  update: defineRoute({
    method: 'PUT',
    path: '/api/icons/:id',
    access: 'session',
    params,
    invalidParams: missing,
    body: z
      .strictObject({ name: z.string().max(ICON_NAME_MAX).optional(), file: file.optional() })
      .refine((value) => value.name !== undefined || value.file !== undefined),
    response: list,
    errors: [...uploadErrors, 'icon-name', 'icon-rejected', 'not-found'],
  }),
  /** An icon cards still show needs a replacement; an empty one leaves their initial. */
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/icons/:id',
    access: 'session',
    params,
    invalidParams: missing,
    body: z.strictObject({ replacement: z.string().max(2048).optional() }),
    response: list,
    errors: ['icon-in-use', 'not-found', 'icon-storage-unavailable'],
  }),
  /** The picture itself (image/webp); revalidated, because a replacement keeps the address. */
  image: defineRoute({
    method: 'GET',
    path: '/api/icons/:id',
    access: 'session',
    params,
    invalidParams: missing,
    response: null,
  }),
};

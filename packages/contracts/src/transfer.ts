import { z } from 'zod';
import { MAX_TRANSFER_CHARS, TRANSFER_SOURCES, type ImportPlan } from '@homora/shared';
import { dto } from './common.js';
import { defineRoute } from './route.js';

const previewBody = z
  .object({
    content: z.string().max(MAX_TRANSFER_CHARS),
    source: z.enum(TRANSFER_SOURCES).optional(),
  })
  .strict();

/** What an import would do, and the configuration version it was planned against. */
export type ImportPreview = { version: number; plan: ImportPlan };
export type ImportResult = { created: number; widgetsCreated: number; plan: ImportPlan };

/** Export and import of services and groups. No secrets or connections enter the file. */
export const configTransfer = {
  /** A file download (YAML unless `format=json`), for a link rather than a fetch. */
  export: defineRoute({
    method: 'GET',
    path: '/api/config/export',
    access: 'session',
    // Anything but `json` downloads YAML.
    query: z.object({ format: z.string().optional() }),
    response: null,
  }),
  preview: defineRoute({
    method: 'POST',
    path: '/api/config/import/preview',
    access: 'session',
    body: previewBody,
    response: dto<ImportPreview>(),
  }),
  apply: defineRoute({
    method: 'POST',
    path: '/api/config/import/apply',
    access: 'session',
    body: previewBody
      .extend({
        keepPrivate: z.boolean().optional(),
        // Every new group goes on this page (the page picker of the import dialog).
        pageId: z.number().int().safe().positive().optional(),
        expectedVersion: z.number().int().safe().nonnegative().optional(),
      })
      .strict(),
    response: dto<ImportResult>(),
  }),
};

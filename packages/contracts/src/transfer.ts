import { z } from 'zod';
import { ISSUE_CODES, MAX_TRANSFER_CHARS, TRANSFER_SOURCES, type ImportPlan } from '@homora/shared';
import { shaped } from './common.js';
import { defineRoute } from './route.js';

const previewBody = z
  .object({
    content: z.string().max(MAX_TRANSFER_CHARS),
    source: z.enum(TRANSFER_SOURCES).optional(),
  })
  .strict();

const existing = z.enum(['new', 'existing']);
export const importPlanSchema = shaped<ImportPlan>()(
  z
    .object({
      groups: z.array(
        z.object({ name: z.string(), status: existing, page: z.string().optional() }),
      ),
      pages: z.array(z.object({ name: z.string(), status: existing })),
      services: z.array(
        z.object({
          group: z.string(),
          name: z.string(),
          url: z.string(),
          alias: z.string().optional(),
          status: z.enum(['new', 'duplicate']),
        }),
      ),
      widgets: z.array(
        z.object({
          page: z.string(),
          name: z.string(),
          type: z.string(),
          status: z.enum(['new', 'skipped']),
        }),
      ),
      heartbeats: z
        .array(z.object({ name: z.string(), status: z.enum(['new', 'duplicate']) }))
        .optional(),
      runbooks: z
        .array(z.object({ title: z.string(), status: z.enum(['new', 'duplicate', 'conflict']) }))
        .optional(),
      issues: z.array(
        z.object({
          path: z.string(),
          code: z.enum(ISSUE_CODES),
          severity: z.enum(['error', 'warning']),
        }),
      ),
      summary: z.object({
        newGroups: z.number(),
        newPages: z.number(),
        newServices: z.number(),
        newWidgets: z.number(),
        newHeartbeats: z.number().optional(),
        newRunbooks: z.number().optional(),
        duplicates: z.number(),
        errors: z.number(),
        warnings: z.number(),
      }),
    })
    .meta({ id: 'ImportPlan' }),
);

/** What an import would do, and the configuration version it was planned against. */
const importPreview = z.object({ version: z.number(), plan: importPlanSchema });
export type ImportPreview = z.output<typeof importPreview>;
const importResult = z.object({
  created: z.number(),
  widgetsCreated: z.number(),
  heartbeatsCreated: z.number().optional(),
  runbooksCreated: z.number().optional(),
  plan: importPlanSchema,
});
export type ImportResult = z.output<typeof importResult>;

/** Export and import of services and groups. No secrets or connections enter the file. */
export const configTransfer = {
  /** A file download (YAML unless `format=json`), for a link rather than a fetch. */
  export: defineRoute({
    method: 'GET',
    path: '/api/config/export',
    access: 'session',
    // Anything but `json` downloads YAML.
    // Runbooks leave only when asked for with `runbooks=true`.
    query: z.object({ format: z.string().optional(), runbooks: z.string().optional() }),
    response: null,
  }),
  preview: defineRoute({
    method: 'POST',
    path: '/api/config/import/preview',
    access: 'session',
    body: previewBody,
    response: importPreview,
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
        // Conflicting runbooks are added as copies instead of skipped.
        copyRunbooks: z.boolean().optional(),
      })
      .strict(),
    response: importResult,
  }),
};

import { z } from 'zod';
import {
  INVENTORY_NOTICES,
  ISSUE_CODES,
  MAX_TRANSFER_CHARS,
  TRANSFER_SOURCES,
  type ImportPlan,
} from '@homora/shared';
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
      pages: z.array(
        z.object({ name: z.string(), status: z.enum(['new', 'existing', 'no-room']) }),
      ),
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
      inventory: z
        .object({
          records: z.array(
            z.object({
              uid: z.string(),
              type: z.enum(['asset', 'diagram']),
              name: z.string(),
              status: z.enum(['new', 'existing', 'copy']),
            }),
          ),
          notices: z.array(
            z.object({
              code: z.enum(INVENTORY_NOTICES),
              name: z.string(),
              item: z.string().optional(),
            }),
          ),
        })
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
        newInventory: z.number().optional(),
        newCapacity: z.number().optional(),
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
  inventoryCreated: z.number().optional(),
  plan: importPlanSchema,
});
export type ImportResult = z.output<typeof importResult>;

/** Export and import of services and groups. No secrets or connections enter the file. */
/** The choices of a reviewed copy to share; the same query reviews it and downloads it. */
const shareQuery = {
  // `share=true` makes the file a reviewed copy: no credentials, query strings or fragments in
  // addresses, and no runbooks or inventory.
  share: z.string().optional(),
  hideHosts: z.string().optional(),
  removeText: z.string().optional(),
  // Comma-separated sections to leave out: widgets, css, monitoring.
  omit: z.string().optional(),
};
const urlChange = z.enum(['credentials', 'query', 'fragment', 'host']);
/** What a reviewed copy removes, before anything is downloaded. */
export const shareReviewSchema = z.object({
  fields: z.array(z.string()),
  changed: z.object({
    credentials: z.number(),
    query: z.number(),
    fragment: z.number(),
    host: z.number(),
  }),
  removed: z.object({
    descriptions: z.number(),
    widgets: z.number(),
    connectionNames: z.number(),
    customCss: z.boolean(),
    monitoring: z.number(),
    runbooks: z.boolean(),
    inventory: z.boolean(),
  }),
  functionLost: z.array(
    z.object({
      name: z.string(),
      field: z.enum(['address', 'check-address', 'icon', 'link']),
      linkName: z.string().nullable(),
      changes: z.array(urlChange),
    }),
  ),
  functionLostTruncated: z.boolean(),
  notDetected: z.literal(true),
});
export type ShareReview = z.output<typeof shareReviewSchema>;

const counted = z.object({
  groups: z.number(),
  services: z.number(),
  pages: z.number(),
  widgets: z.number(),
  heartbeats: z.number(),
});
export const NOT_CARRIED = [
  'credentials',
  'connections',
  'tls-exceptions',
  'background',
  'history',
  'accounts',
] as const;
/**
 * What importing this installation's own export into a destination would do, planned by the same
 * code as a real import. Nothing is written anywhere.
 */
export const migrationSimulationSchema = z.object({
  destination: z.enum(['empty', 'file']),
  counts: z.object({
    source: counted,
    destinationBefore: counted,
    destinationAfter: counted,
  }),
  /** How each portable item ends: kept, left out on purpose, or waiting for a choice. */
  totals: z.object({ preserved: z.number(), omitted: z.number(), pending: z.number() }),
  items: z.array(
    z.object({
      kind: z.enum(['group', 'page', 'card', 'widget', 'heartbeat']),
      name: z.string(),
      outcome: z.enum(['preserved', 'omitted', 'pending']),
      reason: z.enum(['new', 'already-there', 'private-network', 'page-limit', 'widget-skipped']),
    }),
  ),
  itemsTruncated: z.boolean(),
  collisions: z.array(
    z.object({
      kind: z.enum(['card', 'group', 'page']),
      name: z.string(),
      group: z.string().nullable(),
    }),
  ),
  pages: z.array(z.object({ name: z.string(), status: z.enum(['new', 'existing', 'no-room']) })),
  unlinked: z.array(
    z.object({ kind: z.literal('widget-connection'), name: z.string(), page: z.string() }),
  ),
  notCarried: z.array(z.enum(NOT_CARRIED)),
  issues: z.array(
    z.object({ path: z.string(), code: z.string(), severity: z.enum(['error', 'warning']) }),
  ),
  request: z.object({
    bytes: z.number(),
    chars: z.number(),
    maxBytes: z.number(),
    maxChars: z.number(),
    fits: z.boolean(),
    blocked: z.boolean(),
  }),
});
export type MigrationSimulation = z.output<typeof migrationSimulationSchema>;

export const configTransfer = {
  /** Simulates importing this installation's export into an empty destination or an uploaded export. */
  simulate: defineRoute({
    method: 'POST',
    path: '/api/config/migration/simulate',
    access: 'session',
    body: z
      .object({
        destination: z.enum(['empty', 'file']),
        content: z.string().optional(),
      })
      .strict(),
    response: migrationSimulationSchema,
  }),
  /** What a reviewed copy would remove, from the same choices that download it. */
  shareReview: defineRoute({
    method: 'GET',
    path: '/api/config/export/share-review',
    access: 'session',
    query: z.object(shareQuery),
    response: shareReviewSchema,
  }),
  /** A file download (YAML unless `format=json`), for a link rather than a fetch. */
  export: defineRoute({
    method: 'GET',
    path: '/api/config/export',
    access: 'session',
    // Anything but `json` downloads YAML.
    // Runbooks leave only when asked for with `runbooks=true`.
    query: z.object({
      format: z.string().optional(),
      runbooks: z.string().optional(),
      // The physical inventory leaves only with `inventory=true`; it holds sensitive fields.
      inventory: z.string().optional(),
      ...shareQuery,
    }),
    response: null,
  }),
  /** Whether the file the same query downloads can be imported again, before it is downloaded. */
  exportSize: defineRoute({
    method: 'GET',
    path: '/api/config/export/size',
    access: 'session',
    query: z.object({
      format: z.string().optional(),
      runbooks: z.string().optional(),
      inventory: z.string().optional(),
      ...shareQuery,
    }),
    response: z.object({ bytes: z.number(), reimportable: z.boolean() }),
  }),
  preview: defineRoute({
    method: 'POST',
    path: '/api/config/import/preview',
    access: 'session',
    // `pageId` previews the import as it will be applied to the chosen page.
    body: previewBody.extend({ pageId: z.number().int().safe().positive().optional() }).strict(),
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
        // Records of these ids that already exist here are added again as copies.
        copyInventory: z.array(z.string().max(64)).max(5000).optional(),
        // Conflicting runbooks are added as copies instead of skipped.
        copyRunbooks: z.boolean().optional(),
      })
      .strict(),
    response: importResult,
  }),
};

/** Importing records from a spreadsheet: a preview first, then one confirmed, whole change. */
import { z } from 'zod';
import { INVENTORY_LIMITS } from '@homora/shared';
import { inventoryRef } from './inventory-common.js';
import { defineRoute } from './route.js';

/** The columns a file can fill. Every value is text, read as data and never as a formula. */
export const IMPORT_FIELDS = [
  'name',
  'category',
  'manufacturer',
  'model',
  'serial',
  'assetTag',
  'supplier',
  'purchaseDate',
  'amount',
  'currency',
  'warrantyUntil',
  'lifecycle',
  'location',
  'notes',
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

const cell = z.string().max(INVENTORY_LIMITS.notes).default('');
const importRow = z.strictObject({
  name: cell,
  category: cell,
  manufacturer: cell,
  model: cell,
  serial: cell,
  assetTag: cell,
  supplier: cell,
  purchaseDate: cell,
  amount: cell,
  currency: cell,
  warrantyUntil: cell,
  lifecycle: cell,
  location: cell,
  notes: cell,
});
export type ImportRow = z.output<typeof importRow>;
const rows = z.array(importRow).min(1).max(INVENTORY_LIMITS.importRows);

const inventoryImportPreview = z.object({
  rows: z.array(
    z.object({
      status: z.enum(['create', 'duplicate', 'invalid']),
      /** The columns that need fixing. */
      invalid: z.array(z.enum(IMPORT_FIELDS)),
      /** The record already stored, or `null` when an earlier row of the file is the match. */
      duplicateOf: inventoryRef.nullable(),
    }),
  ),
  fingerprint: z.string(),
});
export type InventoryImportPreview = z.output<typeof inventoryImportPreview>;

export const inventoryImportRoutes = {
  preview: defineRoute({
    method: 'POST',
    path: '/api/inventory/import/preview',
    access: 'session',
    body: z.strictObject({ rows }),
    response: inventoryImportPreview,
  }),
  apply: defineRoute({
    method: 'POST',
    path: '/api/inventory/import/apply',
    access: 'session',
    body: z.strictObject({
      rows,
      fingerprint: z.string().max(64),
      /** Creates rows that look like something already stored; without it they are skipped. */
      includeDuplicates: z.boolean(),
    }),
    response: z.object({ created: z.number(), skipped: z.number() }),
  }),
};

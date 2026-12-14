/** Equipment and component records and their categories. Signed-in web interface only. */
import { z } from 'zod';
import {
  ASSET_KINDS,
  ASSET_LIFECYCLES,
  INSTALLATION_FILTERS,
  INVENTORY_LIMITS,
  REVIEW_STATES,
  WARRANTY_STATES,
} from '@homora/shared';
import { numericId, okResponse } from './common.js';
import {
  dateOnly,
  inventoryNotFound,
  inventoryRef,
  inventoryUid,
  longText,
  recordVersion,
  requiredName,
  shortText,
  uidParams,
} from './inventory-common.js';
import { defineRoute } from './route.js';

const fieldKey = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/u);
const label = z.string().trim().max(INVENTORY_LIMITS.specLabel);
const unit = z.string().trim().max(INVENTORY_LIMITS.specUnit);

export const categoryFieldSchema = z.strictObject({ key: fieldKey, label, unit });
export const specSchema = z.strictObject({
  key: fieldKey,
  label,
  unit,
  value: z.string().trim().max(INVENTORY_LIMITS.specValue),
});

const categoryRef = z.object({ uid: z.string(), key: z.string().nullable(), name: z.string() });
export type InventoryCategoryRef = z.output<typeof categoryRef>;

export const inventoryCategorySchema = categoryRef.extend({
  kind: z.enum(ASSET_KINDS),
  fields: z.array(categoryFieldSchema),
  assetCount: z.number().int().nonnegative(),
  version: recordVersion,
});
export type InventoryCategory = z.output<typeof inventoryCategorySchema>;

export const categoryInput = z.strictObject({
  /** Empty keeps the translated name of a starter category. */
  name: z.string().trim().max(INVENTORY_LIMITS.name),
  kind: z.enum(ASSET_KINDS),
  fields: z.array(categoryFieldSchema).max(INVENTORY_LIMITS.fields),
});
export type InventoryCategoryInput = z.output<typeof categoryInput>;

export const assetInputSchema = z.strictObject({
  name: requiredName,
  categoryUid: inventoryUid,
  manufacturer: shortText.default(''),
  model: shortText.default(''),
  serial: shortText.default(''),
  assetTag: shortText.default(''),
  supplier: shortText.default(''),
  purchaseDate: dateOnly.nullable().default(null),
  /** Decimal text in the currency's units; null is unknown and "0" is free. */
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,12}(?:\.\d{0,4})?$/u)
    .nullable()
    .default(null),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/u)
    .nullable()
    .default(null),
  warrantyUntil: dateOnly.nullable().default(null),
  notes: longText.default(''),
  locationUid: inventoryUid.nullable().default(null),
  locationNote: shortText.default(''),
  specs: z.array(specSchema).max(INVENTORY_LIMITS.specs).default([]),
  lifecycle: z.enum(ASSET_LIFECYCLES).default('active'),
});
export type AssetInput = z.output<typeof assetInputSchema>;

const rackRef = inventoryRef.extend({ startU: z.number(), heightU: z.number() });

export const assetSummarySchema = z.object({
  uid: z.string(),
  kind: z.enum(ASSET_KINDS),
  name: z.string(),
  manufacturer: z.string(),
  model: z.string(),
  serial: z.string(),
  assetTag: z.string(),
  category: categoryRef,
  lifecycle: z.enum(ASSET_LIFECYCLES),
  archived: z.boolean(),
  location: inventoryRef.nullable(),
  installedIn: inventoryRef.nullable(),
  rack: rackRef.nullable(),
  warrantyUntil: z.string().nullable(),
  warranty: z.enum(WARRANTY_STATES),
  nextReview: z.string().nullable(),
  review: z.enum(REVIEW_STATES),
  linkCount: z.number().int().nonnegative(),
});
export type AssetSummary = z.output<typeof assetSummarySchema>;

const duplicateSchema = inventoryRef.extend({ reason: z.enum(['serial', 'tag', 'model']) });

export const assetSchema = assetSummarySchema.extend({
  supplier: z.string(),
  purchaseDate: z.string().nullable(),
  amount: z.string().nullable(),
  currency: z.string().nullable(),
  notes: z.string(),
  locationNote: z.string(),
  specs: z.array(specSchema),
  version: recordVersion,
  createdAt: z.number(),
  updatedAt: z.number(),
  /** Records that share an identifier; flagged for review and never merged. */
  duplicates: z.array(duplicateSchema),
});
export type Asset = z.output<typeof assetSchema>;

const assetQuerySchema = z.strictObject({
  q: z.string().max(INVENTORY_LIMITS.search).optional(),
  kind: z.enum(ASSET_KINDS).optional(),
  category: inventoryUid.optional(),
  location: inventoryUid.optional(),
  lifecycle: z.enum(ASSET_LIFECYCLES).optional(),
  installation: z.enum(INSTALLATION_FILTERS).optional(),
  warranty: z.enum(WARRANTY_STATES).optional(),
  maintenance: z.enum(REVIEW_STATES).optional(),
  link: z.enum(['linked', 'unlinked']).optional(),
  monitorId: numericId.optional(),
  archived: z.enum(['true', 'false']).optional(),
  /** The viewer's date, so "expired" matches their calendar. */
  today: dateOnly.optional(),
  page: z
    .union([z.number(), z.string().regex(/^\d{1,5}$/u)])
    .transform(Number)
    .pipe(z.number().int().positive())
    .optional(),
});
export type AssetQuery = z.output<typeof assetQuerySchema>;

export const assetPageSchema = z.object({
  items: z.array(assetSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type AssetPage = z.output<typeof assetPageSchema>;

const count = z.number().int().nonnegative();
const dated = z.object({ count, items: z.array(inventoryRef.extend({ date: z.string() })) });
export const inventoryOverviewSchema = z.object({
  equipment: count,
  components: count,
  spares: count,
  archived: count,
  expiringWarranties: dated,
  expiredWarranties: dated,
  dueReviews: dated,
  overdueReviews: dated,
});
export type InventoryOverview = z.output<typeof inventoryOverviewSchema>;

const todayQuery = z.strictObject({ today: dateOnly.optional() });

export const inventoryCategories = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/categories',
    access: 'session',
    response: z.object({ categories: z.array(inventoryCategorySchema) }),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/inventory/categories',
    access: 'session',
    body: categoryInput,
    response: inventoryCategorySchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/inventory/categories/:uid',
    access: 'session',
    params: uidParams,
    ...inventoryNotFound,
    body: categoryInput.extend({ version: recordVersion }),
    response: inventoryCategorySchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/inventory/categories/:uid',
    access: 'session',
    params: uidParams,
    ...inventoryNotFound,
    response: okResponse,
  }),
};

export const inventoryAssetRoutes = {
  overview: defineRoute({
    method: 'GET',
    path: '/api/inventory/overview',
    access: 'session',
    query: todayQuery,
    response: inventoryOverviewSchema,
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/assets',
    access: 'session',
    query: assetQuerySchema,
    response: assetPageSchema,
  }),
  get: defineRoute({
    method: 'GET',
    path: '/api/inventory/assets/:uid',
    access: 'session',
    params: uidParams,
    ...inventoryNotFound,
    query: todayQuery,
    response: assetSchema,
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/inventory/assets',
    access: 'session',
    body: assetInputSchema,
    response: assetSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/inventory/assets/:uid',
    access: 'session',
    params: uidParams,
    ...inventoryNotFound,
    body: assetInputSchema.extend({ version: recordVersion }),
    response: assetSchema,
  }),
  /** Copies the reusable description only; identifiers and history stay with the original. */
  duplicate: defineRoute({
    method: 'POST',
    path: '/api/inventory/assets/:uid/duplicate',
    access: 'session',
    params: uidParams,
    ...inventoryNotFound,
    body: z.strictObject({ name: requiredName }),
    response: assetSchema,
    status: 201,
  }),
};

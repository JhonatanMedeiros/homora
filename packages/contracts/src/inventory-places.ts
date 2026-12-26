/** Locations, racks and where equipment sits in them. Signed-in web interface only. */
import { z } from 'zod';
import { ASSET_LIFECYCLES, INVENTORY_LIMITS } from '@homora/shared';
import { okResponse } from './common.js';
import {
  inventoryNotFound,
  inventoryUid,
  longText,
  recordVersion,
  requiredName,
  uidParams,
} from './inventory-common.js';
import { assetSchema } from './inventory.js';
import { defineRoute } from './route.js';

const count = z.number().int().nonnegative();
const unit = z.number().int().min(1).max(INVENTORY_LIMITS.rackHeight);

export const locationSchema = z.object({
  uid: z.string(),
  name: z.string(),
  parentUid: z.string().nullable(),
  note: z.string(),
  /** The names from the outermost place down to this one. */
  path: z.array(z.string()),
  assetCount: count,
  rackCount: count,
  version: recordVersion,
});
export type InventoryLocation = z.output<typeof locationSchema>;

export const locationInput = z.strictObject({
  name: requiredName,
  parentUid: inventoryUid.nullable(),
  note: longText.default(''),
});
export type LocationInput = z.output<typeof locationInput>;

export const locationRemovalSchema = z.object({
  /** Places, records and racks that move up to the parent. */
  places: z.array(z.string()),
  assets: z.array(z.string()),
  racks: z.array(z.string()),
  parent: z.string().nullable(),
  /** Rooms of the house plan that stay as drawn and lose the link to this place. */
  planRooms: count,
  fingerprint: z.string(),
});
export type LocationRemoval = z.output<typeof locationRemovalSchema>;

export const rackSchema = z.object({
  uid: z.string(),
  name: z.string(),
  locationUid: z.string().nullable(),
  location: z.array(z.string()),
  heightU: unit,
  usedU: count,
  /** The longest run of adjacent free units. */
  largestFreeU: count,
  version: recordVersion,
});
export type Rack = z.output<typeof rackSchema>;

export const rackItemSchema = z.object({
  assetUid: z.string(),
  name: z.string(),
  manufacturer: z.string(),
  model: z.string(),
  lifecycle: z.enum(ASSET_LIFECYCLES),
  version: recordVersion,
  startU: unit,
  heightU: unit,
});
export type RackItem = z.output<typeof rackItemSchema>;

export const rackDetailSchema = rackSchema.extend({
  items: z.array(rackItemSchema),
  free: z.array(z.object({ startU: unit, heightU: unit })),
});
export type RackDetail = z.output<typeof rackDetailSchema>;

export const rackInput = z.strictObject({
  name: requiredName,
  locationUid: inventoryUid.nullable(),
  heightU: unit,
});
export type RackInput = z.output<typeof rackInput>;

const byUid = { params: uidParams, ...inventoryNotFound } as const;

export const inventoryLocationRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/locations',
    access: 'session',
    response: z.object({ locations: z.array(locationSchema) }),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/inventory/locations',
    access: 'session',
    body: locationInput,
    response: locationSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/inventory/locations/:uid',
    access: 'session',
    ...byUid,
    body: locationInput.extend({ version: recordVersion }),
    response: locationSchema,
  }),
  removal: defineRoute({
    method: 'GET',
    path: '/api/inventory/locations/:uid/removal',
    access: 'session',
    ...byUid,
    response: locationRemovalSchema,
  }),
  remove: defineRoute({
    method: 'POST',
    path: '/api/inventory/locations/:uid/delete',
    access: 'session',
    ...byUid,
    body: z.strictObject({ fingerprint: z.string().max(64) }),
    response: okResponse,
  }),
};

export const inventoryRackRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/racks',
    access: 'session',
    response: z.object({ racks: z.array(rackSchema) }),
  }),
  get: defineRoute({
    method: 'GET',
    path: '/api/inventory/racks/:uid',
    access: 'session',
    ...byUid,
    response: rackDetailSchema,
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/inventory/racks',
    access: 'session',
    body: rackInput,
    response: rackDetailSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/inventory/racks/:uid',
    access: 'session',
    ...byUid,
    body: rackInput.extend({ version: recordVersion }),
    response: rackDetailSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/inventory/racks/:uid',
    access: 'session',
    ...byUid,
    response: okResponse,
  }),
  place: defineRoute({
    method: 'PUT',
    path: '/api/inventory/assets/:uid/placement',
    access: 'session',
    ...byUid,
    body: z.strictObject({
      version: recordVersion,
      rackUid: inventoryUid,
      startU: unit,
      heightU: unit,
    }),
    response: assetSchema,
  }),
  unplace: defineRoute({
    method: 'POST',
    path: '/api/inventory/assets/:uid/unplace',
    access: 'session',
    ...byUid,
    body: z.strictObject({ version: recordVersion }),
    response: assetSchema,
  }),
};

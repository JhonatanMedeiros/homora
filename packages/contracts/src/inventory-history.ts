/** Installed parts, maintenance, archive, restore and deletion. Signed-in web interface only. */
import { z } from 'zod';
import { INVENTORY_LIMITS } from '@homora/shared';
import { idParams, okResponse } from './common.js';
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
import { assetSchema } from './inventory.js';
import { defineRoute } from './route.js';

/** A side of an installation; `uid` is null once that record was deleted. */
const party = z.object({ uid: z.string().nullable(), name: z.string() });

export const installationSchema = z.object({
  id: z.number(),
  component: party,
  host: party,
  slot: z.string(),
  note: z.string(),
  installedOn: z.string(),
  removedOn: z.string().nullable(),
});
export type Installation = z.output<typeof installationSchema>;

export const maintenanceRecordSchema = z.object({
  id: z.number(),
  performedOn: z.string(),
  summary: z.string(),
  details: z.string(),
  nextReview: z.string().nullable(),
  parts: z.array(party),
});
export type MaintenanceRecord = z.output<typeof maintenanceRecordSchema>;

export const assetHistorySchema = z.object({
  installations: z.array(installationSchema),
  maintenance: z.array(maintenanceRecordSchema),
});
export type AssetHistory = z.output<typeof assetHistorySchema>;

const moveInput = z.strictObject({
  version: recordVersion,
  /** Null takes the part out, back to spare stock. */
  hostUid: inventoryUid.nullable(),
  on: dateOnly,
  slot: shortText.default(''),
  note: shortText.default(''),
  /** A part currently in the target that this one takes the place of. */
  replacesUid: inventoryUid.optional(),
});
export type MoveInput = z.output<typeof moveInput>;

export const maintenanceInput = z.strictObject({
  performedOn: dateOnly,
  summary: requiredName,
  details: longText.default(''),
  nextReview: dateOnly.nullable(),
  partUids: z.array(inventoryUid).max(50).default([]),
  otherParts: z.array(z.string().trim().min(1).max(INVENTORY_LIMITS.name)).max(50).default([]),
});
export type MaintenanceInput = z.output<typeof maintenanceInput>;

const rackSpot = z.object({ name: z.string(), startU: z.number(), heightU: z.number() });

export const retirementPreviewSchema = z.object({
  /** The device an installed part is taken out of. */
  installedIn: inventoryRef.nullable(),
  rack: rackSpot.nullable(),
  addresses: z.array(z.string()),
  /** Parts that stay inside. */
  parts: z.array(z.string()),
  /** Manual topology links in force, which archiving ends. */
  topologyLinks: z.number(),
  /** Source readings linked to it now, which archiving unlinks. */
  sourceReadings: z.number(),
});
export type RetirementPreview = z.output<typeof retirementPreviewSchema>;

export const restorePreviewSchema = z.object({
  rack: rackSpot.extend({ free: z.boolean() }).nullable(),
  addresses: z.array(z.object({ uid: z.string(), address: z.string(), free: z.boolean() })),
  host: z.object({ name: z.string(), slot: z.string(), free: z.boolean() }).nullable(),
});
export type RestorePreview = z.output<typeof restorePreviewSchema>;

const retireInput = z.strictObject({
  version: recordVersion,
  mode: z.enum(['archive', 'retire']),
  on: dateOnly,
});
export type RetireInput = z.output<typeof retireInput>;

const restoreInput = z.strictObject({
  version: recordVersion,
  on: dateOnly,
  rack: z.boolean(),
  host: z.boolean(),
  addresses: z.array(inventoryUid).max(100),
});
export type RestoreInput = z.output<typeof restoreInput>;

export const deletionImpactSchema = z.object({
  name: z.string(),
  /** Changes when anything listed here changes, so a stale preview cannot confirm. */
  fingerprint: z.string(),
  parts: z.array(z.string()),
  history: z.number(),
  maintenance: z.number(),
  monitorLinks: z.number(),
  sources: z.number(),
  rack: z.string().nullable(),
  addresses: z.array(z.string()),
  diagrams: z.array(z.string()),
  /** The floor of the house plan it stands on as an access point. */
  floor: z.string().nullable(),
  energy: z.number(),
  /** Manual topology links that name it, ended ones included. */
  topologyLinks: z.number(),
});
export type DeletionImpact = z.output<typeof deletionImpactSchema>;

const asset = { params: uidParams, ...inventoryNotFound } as const;
const path = '/api/inventory/assets/:uid';

export const inventoryChoices = defineRoute({
  method: 'GET',
  path: '/api/inventory/choices',
  access: 'session',
  response: z.object({
    assets: z.array(
      inventoryRef.extend({
        kind: z.enum(['equipment', 'component']),
        installed: z.boolean(),
        /** Already registered as a network device. */
        device: z.boolean(),
      }),
    ),
  }),
});

export const inventoryLifecycle = {
  history: defineRoute({
    method: 'GET',
    path: `${path}/history`,
    access: 'session',
    ...asset,
    response: assetHistorySchema,
  }),
  move: defineRoute({
    method: 'POST',
    path: `${path}/move`,
    access: 'session',
    ...asset,
    body: moveInput,
    response: assetSchema,
  }),
  addMaintenance: defineRoute({
    method: 'POST',
    path: `${path}/maintenance`,
    access: 'session',
    ...asset,
    body: maintenanceInput,
    response: assetHistorySchema,
    status: 201,
  }),
  removeMaintenance: defineRoute({
    method: 'DELETE',
    path: '/api/inventory/maintenance/:id',
    access: 'session',
    params: idParams,
    invalidParams: inventoryNotFound.invalidParams,
    response: okResponse,
  }),
  review: defineRoute({
    method: 'PUT',
    path: `${path}/review`,
    access: 'session',
    ...asset,
    body: z.strictObject({ version: recordVersion, nextReview: dateOnly.nullable() }),
    response: assetSchema,
  }),
  retirementPreview: defineRoute({
    method: 'GET',
    path: `${path}/retirement`,
    access: 'session',
    ...asset,
    response: retirementPreviewSchema,
  }),
  retire: defineRoute({
    method: 'POST',
    path: `${path}/retirement`,
    access: 'session',
    ...asset,
    body: retireInput,
    response: assetSchema,
  }),
  restorePreview: defineRoute({
    method: 'GET',
    path: `${path}/restore`,
    access: 'session',
    ...asset,
    response: restorePreviewSchema,
  }),
  restore: defineRoute({
    method: 'POST',
    path: `${path}/restore`,
    access: 'session',
    ...asset,
    body: restoreInput,
    response: assetSchema,
  }),
  deletionImpact: defineRoute({
    method: 'GET',
    path: `${path}/deletion`,
    access: 'session',
    ...asset,
    response: deletionImpactSchema,
  }),
  remove: defineRoute({
    method: 'POST',
    path: `${path}/delete`,
    access: 'session',
    ...asset,
    body: z.strictObject({ fingerprint: z.string().max(64) }),
    response: okResponse,
  }),
};

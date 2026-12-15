/** The manual address plan. Signed-in web interface only; never public or agent projections. */
import { z } from 'zod';
import { INVENTORY_LIMITS } from '@homora/shared';
import { okResponse } from './common.js';
import {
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

const count = z.number().int().nonnegative();
const ipText = z.string().trim().min(1).max(45);

export const vlanSchema = z.object({
  uid: z.string(),
  tag: z.number().int(),
  name: z.string(),
  note: z.string(),
  version: recordVersion,
});
export type InventoryVlan = z.output<typeof vlanSchema>;

export const subnetSchema = z.object({
  uid: z.string(),
  name: z.string(),
  cidr: z.string(),
  gateway: z.string().nullable(),
  vlanUid: z.string().nullable(),
  note: z.string(),
  recorded: count,
  /** Addresses a host could be given, as text: IPv6 subnets exceed any number type. */
  usable: z.string(),
  /** Share of usable addresses recorded here; null when the subnet is too large to say. */
  percent: z.number().nullable(),
  /** Subnets of other networks covering the same addresses, which is allowed. */
  alsoIn: z.array(z.string()),
  version: recordVersion,
});
export type InventorySubnet = z.output<typeof subnetSchema>;

export const networkSchema = z.object({
  uid: z.string(),
  name: z.string(),
  note: z.string(),
  version: recordVersion,
  vlans: z.array(vlanSchema),
  subnets: z.array(subnetSchema),
});
export type InventoryNetwork = z.output<typeof networkSchema>;

export const addressSchema = z.object({
  uid: z.string(),
  address: z.string(),
  status: z.enum(['reserved', 'assigned']),
  label: z.string(),
  note: z.string(),
  asset: inventoryRef.nullable(),
  network: inventoryRef,
  subnet: inventoryRef,
  releasedAt: z.number().nullable(),
  version: recordVersion,
});
export type InventoryAddress = z.output<typeof addressSchema>;

export const subnetDetailSchema = z.object({
  network: inventoryRef,
  subnet: subnetSchema,
  addresses: z.array(addressSchema),
  /** Ranges with nothing recorded. That is not evidence that they are free. */
  unrecorded: z.array(z.object({ from: z.string(), to: z.string(), size: z.string() })),
});
export type SubnetDetail = z.output<typeof subnetDetailSchema>;

export const networkInput = z.strictObject({ name: requiredName, note: longText.default('') });
export type NetworkInput = z.output<typeof networkInput>;

export const vlanInput = z.strictObject({
  tag: z.number().int().min(1).max(4094),
  name: requiredName,
  note: longText.default(''),
});
export type VlanInput = z.output<typeof vlanInput>;

export const subnetInput = z.strictObject({
  name: requiredName,
  cidr: z.string().trim().min(1).max(49),
  gateway: ipText.nullable().default(null),
  vlanUid: inventoryUid.nullable().default(null),
  note: longText.default(''),
});
export type SubnetInput = z.output<typeof subnetInput>;

export const addressInput = z.strictObject({
  subnetUid: inventoryUid,
  address: ipText,
  status: z.enum(['reserved', 'assigned']),
  assetUid: inventoryUid.nullable().default(null),
  label: shortText.default(''),
  note: longText.default(''),
});
export type AddressInput = z.output<typeof addressInput>;

const byUid = { params: uidParams, ...inventoryNotFound } as const;
const base = '/api/inventory';

export const inventoryNetworkRoutes = {
  list: defineRoute({
    method: 'GET',
    path: `${base}/networks`,
    access: 'session',
    response: z.object({ networks: z.array(networkSchema) }),
  }),
  create: defineRoute({
    method: 'POST',
    path: `${base}/networks`,
    access: 'session',
    body: networkInput,
    response: okResponse,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: `${base}/networks/:uid`,
    access: 'session',
    ...byUid,
    body: networkInput.extend({ version: recordVersion }),
    response: okResponse,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: `${base}/networks/:uid`,
    access: 'session',
    ...byUid,
    response: okResponse,
  }),
  createVlan: defineRoute({
    method: 'POST',
    path: `${base}/networks/:uid/vlans`,
    access: 'session',
    ...byUid,
    body: vlanInput,
    response: okResponse,
    status: 201,
  }),
  updateVlan: defineRoute({
    method: 'PUT',
    path: `${base}/vlans/:uid`,
    access: 'session',
    ...byUid,
    body: vlanInput.extend({ version: recordVersion }),
    response: okResponse,
  }),
  removeVlan: defineRoute({
    method: 'DELETE',
    path: `${base}/vlans/:uid`,
    access: 'session',
    ...byUid,
    response: okResponse,
  }),
  createSubnet: defineRoute({
    method: 'POST',
    path: `${base}/networks/:uid/subnets`,
    access: 'session',
    ...byUid,
    body: subnetInput,
    response: okResponse,
    status: 201,
  }),
  updateSubnet: defineRoute({
    method: 'PUT',
    path: `${base}/subnets/:uid`,
    access: 'session',
    ...byUid,
    body: subnetInput.extend({ version: recordVersion }),
    response: okResponse,
  }),
  removeSubnet: defineRoute({
    method: 'DELETE',
    path: `${base}/subnets/:uid`,
    access: 'session',
    ...byUid,
    response: okResponse,
  }),
  subnet: defineRoute({
    method: 'GET',
    path: `${base}/subnets/:uid`,
    access: 'session',
    ...byUid,
    response: subnetDetailSchema,
  }),
};

export const inventoryAddressRoutes = {
  list: defineRoute({
    method: 'GET',
    path: `${base}/addresses`,
    access: 'session',
    query: z.strictObject({
      q: z.string().max(INVENTORY_LIMITS.search).optional(),
      asset: inventoryUid.optional(),
      released: z.enum(['true', 'false']).optional(),
    }),
    response: z.object({ addresses: z.array(addressSchema), total: count }),
  }),
  create: defineRoute({
    method: 'POST',
    path: `${base}/addresses`,
    access: 'session',
    body: addressInput,
    response: addressSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: `${base}/addresses/:uid`,
    access: 'session',
    ...byUid,
    body: addressInput.extend({ version: recordVersion }),
    response: addressSchema,
  }),
  release: defineRoute({
    method: 'POST',
    path: `${base}/addresses/:uid/release`,
    access: 'session',
    ...byUid,
    body: z.strictObject({ version: recordVersion }),
    response: okResponse,
  }),
};

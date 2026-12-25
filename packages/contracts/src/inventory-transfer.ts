/**
 * The inventory section of a portable file. Records are named by their opaque ids, never by row
 * ids; monitors by name and address; external sources by label only, because a file holds no
 * connection. It is written only when a person asks for it.
 */
import { z } from 'zod';
import { INVENTORY_LIMITS, TOPOLOGY_LIMITS, TOPOLOGY_MEDIA } from '@homora/shared';
import { dateOnly, inventoryUid, longText, requiredName, shortText } from './inventory-common.js';
import { deviceProfileInput } from './inventory-devices.js';
import { diagramEdge, diagramNodeInput } from './inventory-diagrams.js';
import { consumptionInput, readingInput, tariffInput } from './inventory-energy.js';
import { maintenanceInput } from './inventory-history.js';
import { addressInput, networkInput, subnetInput, vlanInput } from './inventory-ipam.js';
import { locationInput, rackInput } from './inventory-places.js';
import { assetInputSchema, categoryInput } from './inventory.js';

const list = <T extends z.ZodType>(item: T, limit: number) => z.array(item).max(limit).default([]);
/** A generous cap on rows that hang from records; the file size limit is what bounds them. */
const HISTORY = 20_000;
const label = z.string().max(INVENTORY_LIMITS.name);
const monitorRef = z.strictObject({ name: z.string().max(200), url: z.string().nullable() });

const asset = assetInputSchema.omit({ categoryUid: true, locationUid: true }).extend({
  uid: inventoryUid,
  categoryUid: inventoryUid,
  locationUid: inventoryUid.nullable(),
  nextReview: dateOnly.nullable().default(null),
  archived: z.boolean().default(false),
  endedOn: dateOnly.nullable().default(null),
});

const installation = z.strictObject({
  componentUid: inventoryUid.nullable(),
  componentName: label,
  hostUid: inventoryUid.nullable(),
  hostName: label,
  slot: shortText.default(''),
  note: longText.default(''),
  installedOn: dateOnly,
  removedOn: dateOnly.nullable(),
});

const maintenance = maintenanceInput.omit({ partUids: true, otherParts: true }).extend({
  assetUid: inventoryUid,
  author: z.string().max(200),
  parts: list(z.strictObject({ assetUid: inventoryUid.nullable(), label }), 100),
});

/** A period the record was out of use; `restoredOn` is null while it still is. */
const stoppage = z.strictObject({
  assetUid: inventoryUid,
  stoppedOn: dateOnly,
  restoredOn: dateOnly.nullable(),
});

const node = diagramNodeInput
  .omit({ monitorId: true })
  .extend({ monitor: monitorRef.nullable().default(null) });

export const inventorySectionSchema = z.strictObject({
  categories: list(
    categoryInput.extend({ uid: inventoryUid, key: z.string().max(40).nullable() }),
    INVENTORY_LIMITS.categories,
  ),
  locations: list(locationInput.extend({ uid: inventoryUid }), INVENTORY_LIMITS.locations),
  racks: list(rackInput.extend({ uid: inventoryUid }), INVENTORY_LIMITS.racks),
  assets: list(asset, INVENTORY_LIMITS.assets),
  /** Network profiles, only as typed: nothing a source collected and no consent travels. */
  devices: z
    .array(deviceProfileInput.extend({ assetUid: inventoryUid, standalone: z.boolean() }))
    .max(INVENTORY_LIMITS.assets)
    .optional(),
  /** Manual topology links in force. Which record an access point is stays with its connection. */
  links: z
    .array(
      z.strictObject({
        assetUid: inventoryUid,
        to: z.discriminatedUnion('type', [
          z.strictObject({
            type: z.literal('device'),
            uid: inventoryUid,
            medium: z.enum(TOPOLOGY_MEDIA),
          }),
          z.strictObject({ type: z.literal('subnet'), uid: inventoryUid }),
          z.strictObject({ type: z.literal('vlan'), uid: inventoryUid }),
          z.strictObject({ type: z.literal('internet') }),
        ]),
        label: shortText,
      }),
    )
    .max(TOPOLOGY_LIMITS.links)
    .optional(),
  installations: list(installation, HISTORY),
  stoppages: list(stoppage, HISTORY),
  maintenance: list(maintenance, HISTORY),
  placements: list(
    z.strictObject({
      assetUid: inventoryUid,
      rackUid: inventoryUid,
      startU: z.number().int().min(1).max(INVENTORY_LIMITS.rackHeight),
      heightU: z.number().int().min(1).max(INVENTORY_LIMITS.rackHeight),
      released: z.boolean(),
    }),
    HISTORY,
  ),
  monitors: list(
    z.strictObject({ assetUid: inventoryUid, monitor: monitorRef, primary: z.boolean() }),
    HISTORY,
  ),
  sources: list(
    z.strictObject({ assetUid: inventoryUid, provider: z.string().max(60), label }),
    HISTORY,
  ),
  networks: list(networkInput.extend({ uid: inventoryUid }), INVENTORY_LIMITS.networks),
  vlans: list(
    vlanInput.extend({ uid: inventoryUid, networkUid: inventoryUid }),
    INVENTORY_LIMITS.vlans,
  ),
  subnets: list(
    subnetInput.extend({ uid: inventoryUid, networkUid: inventoryUid }),
    INVENTORY_LIMITS.subnets,
  ),
  addresses: list(
    addressInput.extend({ uid: inventoryUid, released: z.boolean() }),
    INVENTORY_LIMITS.addresses,
  ),
  tariffs: list(tariffInput, INVENTORY_LIMITS.energyEntries),
  consumption: list(consumptionInput.extend({ assetUid: inventoryUid }), HISTORY),
  readings: list(readingInput.extend({ assetUid: inventoryUid }), HISTORY),
  diagrams: list(
    z.strictObject({
      uid: inventoryUid,
      name: requiredName,
      nodes: list(node, INVENTORY_LIMITS.diagramNodes),
      edges: list(diagramEdge, INVENTORY_LIMITS.diagramEdges),
    }),
    INVENTORY_LIMITS.diagrams,
  ),
});
export type InventorySection = z.output<typeof inventorySectionSchema>;

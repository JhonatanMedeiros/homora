/** The drawings a portable file carries: topology diagrams and the floors of the house plan. */
import { z } from 'zod';
import { INVENTORY_LIMITS } from '@homora/shared';
import { inventoryUid, requiredName } from './inventory-common.js';
import { diagramEdge, diagramNodeInput } from './inventory-diagrams.js';
import { houseFloorsSchema } from './inventory-house.js';

export const list = <T extends z.ZodType>(item: T, limit: number) =>
  z.array(item).max(limit).default([]);
export const monitorRef = z.strictObject({ name: z.string().max(200), url: z.string().nullable() });

const node = diagramNodeInput
  .omit({ monitorId: true })
  .extend({ monitor: monitorRef.nullable().default(null) });

export const diagramsSection = list(
  z.strictObject({
    uid: inventoryUid,
    name: requiredName,
    nodes: list(node, INVENTORY_LIMITS.diagramNodes),
    edges: list(diagramEdge, INVENTORY_LIMITS.diagramEdges),
  }),
  INVENTORY_LIMITS.diagrams,
);

export const houseSection = houseFloorsSchema.optional();

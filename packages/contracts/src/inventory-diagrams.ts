/** Hand-drawn diagrams. A line on one is a drawing: it changes no dependency, rack or address. */
import { z } from 'zod';
import { INVENTORY_LIMITS } from '@homora/shared';
import { okResponse } from './common.js';
import {
  inventoryNotFound,
  inventoryUid,
  recordVersion,
  requiredName,
  uidParams,
} from './inventory-common.js';
import { defineRoute } from './route.js';

export const DIAGRAM_NODE_KINDS = ['asset', 'service', 'text', 'group'] as const;

const elementId = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/u);
const coordinate = z
  .number()
  .int()
  .min(-INVENTORY_LIMITS.diagramExtent)
  .max(INVENTORY_LIMITS.diagramExtent);
const label = z.string().max(INVENTORY_LIMITS.annotation);

const nodeShape = {
  id: elementId,
  kind: z.enum(DIAGRAM_NODE_KINDS),
  assetUid: inventoryUid.nullable(),
  monitorId: z.number().int().positive().nullable(),
  /** A note's text, a group's title, or the last known name of what is referenced. */
  label,
  x: coordinate,
  y: coordinate,
  width: z.number().int().min(40).max(4000),
  height: z.number().int().min(24).max(4000),
};
export const diagramEdge = z.strictObject({ id: elementId, from: elementId, to: elementId, label });
export type DiagramEdge = z.output<typeof diagramEdge>;

export const diagramNodeInput = z.strictObject(nodeShape);
export type DiagramNodeInput = z.output<typeof diagramNodeInput>;

export const diagramInput = z.strictObject({
  name: requiredName,
  nodes: z.array(diagramNodeInput).max(INVENTORY_LIMITS.diagramNodes),
  edges: z.array(diagramEdge).max(INVENTORY_LIMITS.diagramEdges),
});
export type DiagramInput = z.output<typeof diagramInput>;

export const diagramNodeSchema = z.object({
  ...nodeShape,
  /** What became of the record or service a node points at; `null` for text and groups. */
  reference: z.enum(['present', 'archived', 'missing']).nullable(),
  /** What a monitor last saw; `null` when nothing watches it. */
  observed: z
    .object({
      status: z.enum(['available', 'unavailable', 'unknown']),
      stale: z.boolean(),
      checkedAt: z.string().nullable(),
    })
    .nullable(),
});
export type DiagramNode = z.output<typeof diagramNodeSchema>;

export const diagramSchema = z.object({
  uid: z.string(),
  name: z.string(),
  version: z.number(),
  nodes: z.array(diagramNodeSchema),
  edges: z.array(diagramEdge),
});
export type Diagram = z.output<typeof diagramSchema>;

const byUid = { params: uidParams, ...inventoryNotFound } as const;

export const inventoryDiagramRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/diagrams',
    access: 'session',
    response: z.object({
      diagrams: z.array(z.object({ uid: z.string(), name: z.string(), nodes: z.number() })),
    }),
  }),
  get: defineRoute({
    method: 'GET',
    path: '/api/inventory/diagrams/:uid',
    access: 'session',
    ...byUid,
    response: diagramSchema,
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/inventory/diagrams',
    access: 'session',
    body: z.strictObject({ name: requiredName }),
    response: diagramSchema,
  }),
  save: defineRoute({
    method: 'PUT',
    path: '/api/inventory/diagrams/:uid',
    access: 'session',
    ...byUid,
    body: diagramInput.extend({ version: recordVersion }),
    response: diagramSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/inventory/diagrams/:uid',
    access: 'session',
    ...byUid,
    response: okResponse,
  }),
};

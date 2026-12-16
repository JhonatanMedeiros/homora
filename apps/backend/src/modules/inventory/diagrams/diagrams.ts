import type { DatabaseSync } from 'node:sqlite';
import { count, eq } from 'drizzle-orm';
import type { Diagram, DiagramInput } from '@homora/contracts';
import {
  inventoryDiagramEdges,
  inventoryDiagramNodes,
  inventoryDiagrams,
  syncDatabase,
} from '@homora/db';
import { INVENTORY_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { describeNodes, storedReference } from './diagram-references.js';
import { InventoryError } from '../errors.js';
import { newUid, requireRoom, requireVersion } from '../lookups.js';
import type { MonitorStates } from '../monitor-links.js';

const diagrams = inventoryDiagrams;
const nodes = inventoryDiagramNodes;
const edges = inventoryDiagramEdges;

function diagramRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db).select().from(diagrams).where(eq(diagrams.uid, uid)).get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

export function listDiagrams(db: DatabaseSync) {
  return syncDatabase(db)
    .select({ uid: diagrams.uid, name: diagrams.name, nodes: count(nodes.nodeId) })
    .from(diagrams)
    .leftJoin(nodes, eq(nodes.diagramId, diagrams.id))
    .groupBy(diagrams.id)
    .orderBy(diagrams.name, diagrams.id)
    .all();
}

export function getDiagram(db: DatabaseSync, uid: string, states: MonitorStates): Diagram {
  const store = syncDatabase(db);
  const row = diagramRow(db, uid);
  const held = store
    .select()
    .from(nodes)
    .where(eq(nodes.diagramId, row.id))
    .orderBy(nodes.position)
    .all();
  return {
    uid: row.uid,
    name: row.name,
    version: row.version,
    nodes: describeNodes(db, held, states),
    edges: store
      .select({ id: edges.edgeId, from: edges.fromNode, to: edges.toNode, label: edges.label })
      .from(edges)
      .where(eq(edges.diagramId, row.id))
      .all(),
  };
}

export function createDiagram(
  db: DatabaseSync,
  name: string,
  options: { uid?: string; now?: number } = {},
) {
  return atomically(db, () => {
    requireRoom(db, diagrams, INVENTORY_LIMITS.diagrams);
    const uid = options.uid ?? newUid();
    const now = options.now ?? Date.now();
    syncDatabase(db).insert(diagrams).values({ uid, name, createdAt: now, updatedAt: now }).run();
    return uid;
  });
}

const distinct = (ids: readonly string[]) => new Set(ids).size === ids.length;

/** Element ids are unique, and every line joins two nodes of this diagram. */
function requireWhole(input: DiagramInput) {
  const known = new Set(input.nodes.map((node) => node.id));
  if (
    !distinct(input.nodes.map((node) => node.id)) ||
    !distinct(input.edges.map((edge) => edge.id)) ||
    input.edges.some(
      (edge) => edge.from === edge.to || !known.has(edge.from) || !known.has(edge.to),
    )
  )
    throw new InventoryError('inventory-invalid');
}

/** Replaces the whole drawing, or nothing: a copy someone else saved over is refused. */
export function saveDiagram(
  db: DatabaseSync,
  uid: string,
  input: DiagramInput & { version: number },
) {
  atomically(db, () => {
    const store = syncDatabase(db);
    const row = diagramRow(db, uid);
    requireVersion(row.version, input.version);
    requireWhole(input);
    store.delete(nodes).where(eq(nodes.diagramId, row.id)).run();
    store.delete(edges).where(eq(edges.diagramId, row.id)).run();
    for (const [position, node] of input.nodes.entries())
      store
        .insert(nodes)
        .values({
          ...storedReference(db, node),
          diagramId: row.id,
          nodeId: node.id,
          kind: node.kind,
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
          position,
        })
        .run();
    for (const edge of input.edges)
      store
        .insert(edges)
        .values({
          diagramId: row.id,
          edgeId: edge.id,
          fromNode: edge.from,
          toNode: edge.to,
          label: edge.label,
        })
        .run();
    store
      .update(diagrams)
      .set({ name: input.name, version: row.version + 1, updatedAt: Date.now() })
      .where(eq(diagrams.id, row.id))
      .run();
  });
}

export function removeDiagram(db: DatabaseSync, uid: string) {
  const row = diagramRow(db, uid);
  syncDatabase(db).delete(diagrams).where(eq(diagrams.id, row.id)).run();
}

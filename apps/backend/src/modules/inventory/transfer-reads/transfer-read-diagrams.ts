import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import {
  inventoryDiagramEdges,
  inventoryDiagramNodes,
  inventoryDiagrams,
  syncDatabase,
} from '@homora/db';
import { eq } from 'drizzle-orm';
import { assetUids, monitorRefs } from '../transfer-ids.js';

export function readDiagrams(db: DatabaseSync): InventorySection['diagrams'] {
  const store = syncDatabase(db);
  const uid = assetUids(db);
  const watched = monitorRefs(db);
  return store
    .select()
    .from(inventoryDiagrams)
    .orderBy(inventoryDiagrams.id)
    .all()
    .map((diagram) => ({
      uid: diagram.uid,
      name: diagram.name,
      nodes: store
        .select()
        .from(inventoryDiagramNodes)
        .where(eq(inventoryDiagramNodes.diagramId, diagram.id))
        .orderBy(inventoryDiagramNodes.position)
        .all()
        .map((node) => ({
          id: node.nodeId,
          kind: node.kind,
          assetUid: node.assetId === null ? null : uid.get(node.assetId)!,
          monitor: node.monitorId === null ? null : watched.get(node.monitorId)!,
          label: node.label,
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
        })),
      edges: store
        .select()
        .from(inventoryDiagramEdges)
        .where(eq(inventoryDiagramEdges.diagramId, diagram.id))
        .all()
        .map((edge) => ({
          id: edge.edgeId,
          from: edge.fromNode,
          to: edge.toNode,
          label: edge.label,
        })),
    }));
}

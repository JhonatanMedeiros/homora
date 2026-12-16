import type { InventorySection } from '@homora/contracts';
import { inventoryAssets, inventoryDiagrams, syncDatabase } from '@homora/db';
import { createDiagram, saveDiagram } from '../diagrams/index.js';
import { newUid } from '../lookups.js';
import { attempt, local, notice, type ImportContext } from '../transfer-context.js';
import { findMonitor, isIncoming, type IncomingMonitor } from './transfer-write-monitors.js';

type Node = InventorySection['diagrams'][number]['nodes'][number];

/** A node whose record or service is not here keeps its name and says it is missing. */
function nodeInput(
  context: ImportContext,
  assets: ReadonlySet<string>,
  incoming: readonly IncomingMonitor[],
  { monitor, assetUid, ...node }: Node,
) {
  const asset = assetUid === null ? null : local(context, assetUid);
  const monitorId = monitor ? findMonitor(context.db, monitor) : null;
  if (monitor && monitorId === null && !isIncoming(incoming, monitor))
    notice(context, 'monitor-missing', monitor.name);
  return { ...node, assetUid: asset !== null && assets.has(asset) ? asset : null, monitorId };
}

export function writeDiagrams(
  context: ImportContext,
  section: InventorySection,
  options: { copy: ReadonlySet<string>; incoming: readonly IncomingMonitor[] },
) {
  const store = syncDatabase(context.db);
  const assets = new Set(
    store
      .select({ uid: inventoryAssets.uid })
      .from(inventoryAssets)
      .all()
      .map((row) => row.uid),
  );
  const held = new Set(
    store
      .select({ uid: inventoryDiagrams.uid })
      .from(inventoryDiagrams)
      .all()
      .map((row) => row.uid),
  );
  for (const { uid, name, nodes, edges } of section.diagrams) {
    const exists = held.has(uid);
    const entry = { uid, type: 'diagram' as const, name };
    if (exists && !options.copy.has(uid)) {
      context.report.records.push({ ...entry, status: 'existing' });
      continue;
    }
    const added = attempt(context, name, () => {
      const created = createDiagram(context.db, name, { uid: exists ? newUid() : uid });
      saveDiagram(context.db, created, {
        version: 1,
        name,
        nodes: nodes.map((node) => nodeInput(context, assets, options.incoming, node)),
        edges,
      });
    });
    if (added) context.report.records.push({ ...entry, status: exists ? 'copy' : 'new' });
  }
}

/**
 * Public interface of the physical inventory. Paired phones and watches are another capability,
 * the devices module; nothing here is exposed to them or to the public status page.
 */
export { registerInventoryModule } from './inventory.module.js';
export { createInventoryTransfer, type InventoryImport } from './transfer.js';
export { registerMcpInventoryTools } from './inventory.mcp.js';
export { inventoryBaseState, inventoryBefore, inventoryProposal } from './inventory.proposals.js';
export { assetUidOf } from './lookups.js';
export { recordSightings, readSourceCoverage, type SightingBatch } from './devices/index.js';
export { readImpact } from './impact/index.js';
export { agentVisibleRefs } from './agent-access.js';

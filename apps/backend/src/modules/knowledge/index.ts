/**
 * Public interface of the knowledge capability: recorded solutions, runbooks, checklist runs and
 * what agents may read or propose about them.
 */
export { captureIncidentContext } from './context.js';
export { registerKnowledgeModule } from './knowledge.module.js';
export { createResolutionStore } from './resolutions.js';
export { registerMcpKnowledgeTools } from './knowledge.mcp.js';
export { runbookBaseState, runbookBefore, runbookProposal } from './knowledge.proposals.js';
export { createRunbookTransfer } from './transfer.js';
export { createKnowledgeWriter, type KnowledgeWriter } from './route-context.js';

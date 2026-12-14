/**
 * Public interface of the knowledge capability: recorded solutions, runbooks, checklist runs and
 * what agents may read or propose about them.
 */
export { captureIncidentContext } from './context.js';
export { registerKnowledgeModule } from './knowledge.module.js';
export { createResolutionStore } from './resolutions.js';

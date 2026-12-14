import { runbookProposal } from '../../knowledge/index.js';
import { pageProposal } from '../../pages/index.js';

/** Kinds whose change is something a person wrote or arranged: pages and runbooks. */
export const contentProposals = [pageProposal, runbookProposal] as const;
export { pageChangeSchema } from '../../pages/index.js';

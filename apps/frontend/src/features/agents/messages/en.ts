import { en as agentManagement } from './agent-management.en';
import { en as proposalReview } from './proposal-review.en';

/** The text of the agents domain in English, which defines its keys. */
export const en = {
  ...agentManagement,
  ...proposalReview,
} as const;

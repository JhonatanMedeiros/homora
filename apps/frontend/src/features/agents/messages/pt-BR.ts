import type { en } from './en';
import { ptBR as agentManagement } from './agent-management.pt-br';
import { ptBR as proposalReview } from './proposal-review.pt-br';

/** The text of the agents domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...agentManagement,
  ...proposalReview,
};

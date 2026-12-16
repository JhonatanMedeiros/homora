import { ptBR as incidentUpdates } from './incident-updates.pt-br';
import { ptBR as knowledge } from './knowledge.pt-br';
import { ptBR as runbooks } from './runbooks.pt-br';
import { ptBR as runs } from './runs.pt-br';
import { insightsPtBR as insights } from './portuguese/index';

/** What can be read and written about an incident. */
export const ptBR = {
  ...incidentUpdates,
  ...knowledge,
  ...runbooks,
  ...runs,
  ...insights,
} as const;

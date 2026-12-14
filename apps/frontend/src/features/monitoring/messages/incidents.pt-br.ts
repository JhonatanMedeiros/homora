import { ptBR as incidentUpdates } from './incident-updates.pt-br';
import { ptBR as knowledge } from './knowledge.pt-br';
import { ptBR as runbooks } from './runbooks.pt-br';

/** What can be read and written about an incident. */
export const ptBR = { ...incidentUpdates, ...knowledge, ...runbooks } as const;

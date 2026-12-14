import { en as incidentUpdates } from './incident-updates.en';
import { en as knowledge } from './knowledge.en';

/** What can be read and written about an incident. */
export const en = { ...incidentUpdates, ...knowledge } as const;

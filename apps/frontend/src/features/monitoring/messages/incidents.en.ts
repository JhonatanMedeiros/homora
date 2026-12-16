import { en as incidentUpdates } from './incident-updates.en';
import { en as knowledge } from './knowledge.en';
import { en as runbooks } from './runbooks.en';
import { en as runs } from './runs.en';
import { insightsEn as insights } from './english/index';

/** What can be read and written about an incident. */
export const en = { ...incidentUpdates, ...knowledge, ...runbooks, ...runs, ...insights } as const;

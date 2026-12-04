import { en as connections } from './connections';
import { en as resources } from './resources';
import { en as integrations } from './integrations';

/** The text of the integrations domain in English, which defines its keys. */
export const en = {
  ...connections,
  ...resources,
  ...integrations,
} as const;

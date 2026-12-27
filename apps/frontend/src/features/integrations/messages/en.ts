import { en as connections } from './connections.en';
import { en as resources } from './resources.en';
import { en as integrations } from './integrations.en';

import { en as network } from './network.en';
import { en as speedtest } from './speedtest.en';
/** The text of the integrations domain in English, which defines its keys. */
export const en = {
  ...connections,
  ...resources,
  ...integrations,
  ...network,
  ...speedtest,
} as const;

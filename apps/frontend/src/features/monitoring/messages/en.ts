import { en as serviceCards } from './service-cards';
import { en as checks } from './checks';
import { en as uptimeStatus } from './uptime-status';
import { en as status } from './status';
import { en as serviceDetail } from './service-detail';
import { en as incidentUpdates } from './incident-updates';
import { en as probes } from './probes';

/** The text of the monitoring domain in English, which defines its keys. */
export const en = {
  ...serviceCards,
  ...checks,
  ...uptimeStatus,
  ...status,
  ...serviceDetail,
  ...incidentUpdates,
  ...probes,
} as const;

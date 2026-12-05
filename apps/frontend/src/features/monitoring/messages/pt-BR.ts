import type { en } from './en';
import { ptBR as serviceCards } from './service-cards';
import { ptBR as checks } from './checks';
import { ptBR as uptimeStatus } from './uptime-status';
import { ptBR as status } from './status';
import { ptBR as serviceDetail } from './service-detail';
import { ptBR as incidentUpdates } from './incident-updates';
import { ptBR as probes } from './probes';

/** The text of the monitoring domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...serviceCards,
  ...checks,
  ...uptimeStatus,
  ...status,
  ...serviceDetail,
  ...incidentUpdates,
  ...probes,
};

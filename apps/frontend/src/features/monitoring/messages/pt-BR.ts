import { capacityPtBr, checksPtBr, impactPtBr, networkPtBr } from './portuguese/index';
import { ptBR as alertCenter } from './alert-center.pt-br';
import { ptBR as alertRules } from './alert-rules.pt-br';
import type { en } from './en';
import { ptBR as serviceCards } from './service-cards.pt-br';
import { ptBR as uptimeStatus } from './uptime-status.pt-br';
import { ptBR as status } from './status.pt-br';
import { ptBR as serviceDetail } from './service-detail.pt-br';
import { ptBR as incidents } from './incidents.pt-br';
import { ptBR as probes } from './probes.pt-br';
import { ptBR as heartbeats } from './heartbeats';

/** The text of the monitoring domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...capacityPtBr,
  ...networkPtBr,
  ...serviceCards,
  ...checksPtBr,
  ...uptimeStatus,
  ...status,
  ...serviceDetail,
  ...incidents,
  ...probes,
  ...impactPtBr,
  ...heartbeats,
  ...alertCenter,
  ...alertRules,
};

import { capacityEn, checksEn, impactEn, networkEn } from './english/index';
import { en as alertCenter } from './alert-center.en';
import { en as alertRules } from './alert-rules.en';
import { en as serviceCards } from './service-cards.en';
import { en as uptimeStatus } from './uptime-status.en';
import { en as status } from './status.en';
import { en as serviceDetail } from './service-detail.en';
import { en as incidents } from './incidents.en';
import { en as probes } from './probes.en';
import { en as heartbeats } from './heartbeats';

/** The text of the monitoring domain in English, which defines its keys. */
export const en = {
  ...capacityEn,
  ...networkEn,
  ...serviceCards,
  ...checksEn,
  ...uptimeStatus,
  ...status,
  ...serviceDetail,
  ...incidents,
  ...probes,
  ...impactEn,
  ...heartbeats,
  ...alertCenter,
  ...alertRules,
} as const;

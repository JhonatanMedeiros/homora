import { en as topologyEn } from '@/features/topology/messages/en';
import { en as monitoringEn } from '@/features/monitoring/messages/en';
import { en as catalogEn } from '@/features/catalog/messages/en';
import { en as integrationsEn } from '@/features/integrations/messages/en';
import { en as agentsEn } from '@/features/agents/messages/en';
import { en as workspaceEn } from '@/features/workspace/messages/en';
import { en as settingsEn } from '@/features/settings/messages/en';
import { en as shellEn } from '@/features/shell/messages/en';

/** Each domain's own text, by language; the order is the domains' order, lowest first. */
export const englishDomains = {
  topology: topologyEn,
  monitoring: monitoringEn,
  catalog: catalogEn,
  integrations: integrationsEn,
  agents: agentsEn,
  workspace: workspaceEn,
  settings: settingsEn,
  shell: shellEn,
};

import { en as topologyEn } from '@/features/topology/messages/en';
import { en as monitoringEn } from '@/features/monitoring/messages/en';
import { en as catalogEn } from '@/features/catalog/messages/en';
import { en as integrationsEn } from '@/features/integrations/messages/en';
import { en as agentsEn } from '@/features/agents/messages/en';
import { en as workspaceEn } from '@/features/workspace/messages/en';
import { en as settingsEn } from '@/features/settings/messages/en';
import { en as shellEn } from '@/features/shell/messages/en';
import { ptBR as topologyPtBR } from '@/features/topology/messages/pt-BR';
import { ptBR as monitoringPtBR } from '@/features/monitoring/messages/pt-BR';
import { ptBR as catalogPtBR } from '@/features/catalog/messages/pt-BR';
import { ptBR as integrationsPtBR } from '@/features/integrations/messages/pt-BR';
import { ptBR as agentsPtBR } from '@/features/agents/messages/pt-BR';
import { ptBR as workspacePtBR } from '@/features/workspace/messages/pt-BR';
import { ptBR as settingsPtBR } from '@/features/settings/messages/pt-BR';
import { ptBR as shellPtBR } from '@/features/shell/messages/pt-BR';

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

export const portugueseDomains = {
  topology: topologyPtBR,
  monitoring: monitoringPtBR,
  catalog: catalogPtBR,
  integrations: integrationsPtBR,
  agents: agentsPtBR,
  workspace: workspacePtBR,
  settings: settingsPtBR,
  shell: shellPtBR,
};

import { ptBR as topologyPtBR } from '@/features/topology/messages/pt-BR';
import { ptBR as monitoringPtBR } from '@/features/monitoring/messages/pt-BR';
import { ptBR as catalogPtBR } from '@/features/catalog/messages/pt-BR';
import { ptBR as integrationsPtBR } from '@/features/integrations/messages/pt-BR';
import { ptBR as agentsPtBR } from '@/features/agents/messages/pt-BR';
import { ptBR as workspacePtBR } from '@/features/workspace/messages/pt-BR';
import { ptBR as settingsPtBR } from '@/features/settings/messages/pt-BR';
import { ptBR as shellPtBR } from '@/features/shell/messages/pt-BR';

/** The Portuguese counterpart of `domain-catalogs.en.ts`, in the same order. */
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

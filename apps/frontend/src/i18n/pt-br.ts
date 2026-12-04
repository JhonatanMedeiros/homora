import { ptBR as shared } from '@homora/i18n/frontend';
import { widgetPortuguese } from '@homora/widgets/translations';
import { integrationPortuguese } from '@homora/integrations/translations';
import { ptBR as topology } from '@/features/topology/messages/pt-BR';
import { ptBR as monitoring } from '@/features/monitoring/messages/pt-BR';
import { ptBR as catalog } from '@/features/catalog/messages/pt-BR';
import { ptBR as integrations } from '@/features/integrations/messages/pt-BR';
import { ptBR as agents } from '@/features/agents/messages/pt-BR';
import { ptBR as workspace } from '@/features/workspace/messages/pt-BR';
import { ptBR as settings } from '@/features/settings/messages/pt-BR';
import { ptBR as shell } from '@/features/shell/messages/pt-BR';
import type { MessageKey } from './en';

export const domainCatalogs = {
  topology,
  monitoring,
  catalog,
  integrations,
  agents,
  workspace,
  settings,
  shell,
};

export const ptBR: Record<MessageKey, string> = {
  ...shared,
  ...topology,
  ...monitoring,
  ...catalog,
  ...integrations,
  ...agents,
  ...workspace,
  ...settings,
  ...shell,
  ...integrationPortuguese,
  ...widgetPortuguese,
};

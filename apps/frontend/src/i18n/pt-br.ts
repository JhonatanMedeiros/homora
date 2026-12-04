import { ptBR as shared } from '@homora/i18n/frontend';
import { widgetPortuguese } from '@homora/widgets/translations';
import { portugueseDomains } from './domain-catalogs';
import { integrationPortuguese } from '@homora/integrations/translations';
import type { MessageKey } from './en';

export const ptBR: Record<MessageKey, string> = {
  ...shared,
  ...portugueseDomains.topology,
  ...portugueseDomains.monitoring,
  ...portugueseDomains.catalog,
  ...portugueseDomains.integrations,
  ...portugueseDomains.agents,
  ...portugueseDomains.workspace,
  ...portugueseDomains.settings,
  ...portugueseDomains.shell,
  ...integrationPortuguese,
  ...widgetPortuguese,
};

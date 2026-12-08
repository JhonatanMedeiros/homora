import { ptBR as shared } from '@homora/i18n/frontend/pt-br';
import { widgetPortuguese } from '@homora/widgets/translations/pt-br';
import { portugueseDomains } from './domain-catalogs.pt-br';
import { integrationPortuguese } from '@homora/integrations/translations/pt-br';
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

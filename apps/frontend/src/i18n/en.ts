import { en as shared } from '@homora/i18n/frontend';
import { widgetEnglish } from '@homora/widgets/translations';
import { englishDomains } from './domain-catalogs';
import { integrationEnglish } from '@homora/integrations/translations';

/** Every domain's text joined with the shared, integration and widget catalogs; English sets the keys. */
export const en = {
  ...shared,
  ...englishDomains.topology,
  ...englishDomains.monitoring,
  ...englishDomains.catalog,
  ...englishDomains.integrations,
  ...englishDomains.agents,
  ...englishDomains.workspace,
  ...englishDomains.settings,
  ...englishDomains.shell,
  ...integrationEnglish,
  ...widgetEnglish,
} as const;
export type MessageKey = keyof typeof en;

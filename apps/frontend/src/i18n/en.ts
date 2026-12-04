import { en as shared } from '@homora/i18n/frontend';
import { widgetEnglish } from '@homora/widgets/translations';
import { integrationEnglish } from '@homora/integrations/translations';
import { en as topology } from '@/features/topology/messages/en';
import { en as monitoring } from '@/features/monitoring/messages/en';
import { en as catalog } from '@/features/catalog/messages/en';
import { en as integrations } from '@/features/integrations/messages/en';
import { en as agents } from '@/features/agents/messages/en';
import { en as workspace } from '@/features/workspace/messages/en';
import { en as settings } from '@/features/settings/messages/en';
import { en as shell } from '@/features/shell/messages/en';

/** Every domain's text joined with the shared, integration and widget catalogs; English sets the keys. */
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

export const en = {
  ...shared,
  ...topology,
  ...monitoring,
  ...catalog,
  ...integrations,
  ...agents,
  ...workspace,
  ...settings,
  ...shell,
  ...integrationEnglish,
  ...widgetEnglish,
} as const;
export type MessageKey = keyof typeof en;

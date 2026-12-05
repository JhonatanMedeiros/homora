import type { en } from './en';
import { ptBR as serviceForm } from './service-form';
import { ptBR as serviceLinks } from './service-links';
import { ptBR as transfer } from './transfer';

/** The text of the catalog domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...serviceForm,
  ...serviceLinks,
  ...transfer,
};

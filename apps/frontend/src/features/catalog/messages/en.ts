import { en as serviceForm } from './service-form';
import { en as serviceLinks } from './service-links';
import { en as transfer } from './transfer';

/** The text of the catalog domain in English, which defines its keys. */
export const en = {
  ...serviceForm,
  ...serviceLinks,
  ...transfer,
} as const;

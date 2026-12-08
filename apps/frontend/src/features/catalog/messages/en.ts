import { en as serviceForm } from './service-form.en';
import { en as serviceLinks } from './service-links.en';
import { en as transfer } from './transfer.en';

/** The text of the catalog domain in English, which defines its keys. */
export const en = {
  ...serviceForm,
  ...serviceLinks,
  ...transfer,
} as const;

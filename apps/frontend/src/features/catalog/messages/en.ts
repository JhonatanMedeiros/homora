import { en as icons } from './icons.en';
import { en as inventory } from './inventory.en';
import { en as network } from './network.en';
import { en as serviceForm } from './service-form.en';
import { en as serviceLinks } from './service-links.en';
import { en as transfer } from './transfer.en';

/** The text of the catalog domain in English, which defines its keys. */
export const en = {
  ...icons,
  ...inventory,
  ...network,
  ...serviceForm,
  ...serviceLinks,
  ...transfer,
} as const;

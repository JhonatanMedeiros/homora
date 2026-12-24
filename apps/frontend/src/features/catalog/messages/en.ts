import { en as devices } from './devices.en';
import { en as icons } from './icons.en';
import { en as inventory } from './inventory.en';
import { en as networkEvents } from './network-events.en';
import { en as serviceForm } from './service-form.en';
import { en as serviceLinks } from './service-links.en';
import { en as topology } from './topology.en';
import { en as traffic } from './traffic.en';
import { en as transfer } from './transfer.en';
import { en as wifi } from './wifi.en';

/** The text of the catalog domain in English, which defines its keys. */
export const en = {
  ...devices,
  ...icons,
  ...inventory,
  ...networkEvents,
  ...serviceForm,
  ...serviceLinks,
  ...topology,
  ...traffic,
  ...transfer,
  ...wifi,
} as const;

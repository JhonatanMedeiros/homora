import type { en } from './en';
import { ptBR as devices } from './devices.pt-br';
import { ptBR as icons } from './icons.pt-br';
import { ptBR as inventory } from './inventory.pt-br';
import { ptBR as networkEvents } from './network-events.pt-br';
import { ptBR as serviceForm } from './service-form.pt-br';
import { ptBR as serviceLinks } from './service-links.pt-br';
import { ptBR as topology } from './topology.pt-br';
import { ptBR as traffic } from './traffic.pt-br';
import { ptBR as transfer } from './transfer.pt-br';
import { ptBR as wifi } from './wifi.pt-br';

/** The text of the catalog domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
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
};

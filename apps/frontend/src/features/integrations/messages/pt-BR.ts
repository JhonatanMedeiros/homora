import type { en } from './en';
import { ptBR as connections } from './connections.pt-br';
import { ptBR as resources } from './resources.pt-br';
import { ptBR as integrations } from './integrations.pt-br';

import { ptBR as network } from './network.pt-br';
import { ptBR as speedtest } from './speedtest.pt-br';
/** The text of the integrations domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...connections,
  ...resources,
  ...integrations,
  ...network,
  ...speedtest,
};

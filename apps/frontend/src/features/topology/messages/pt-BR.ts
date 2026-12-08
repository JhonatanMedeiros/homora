import type { en } from './en';
import { ptBR as hosts } from './hosts.pt-br';

/** The text of the topology domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...hosts,
};

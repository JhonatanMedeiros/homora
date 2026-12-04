import type { en } from './en';
import { ptBR as connections } from './connections';
import { ptBR as resources } from './resources';
import { ptBR as integrations } from './integrations';

/** The text of the integrations domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...connections,
  ...resources,
  ...integrations,
};

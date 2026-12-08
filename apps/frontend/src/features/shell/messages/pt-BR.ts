import type { en } from './en';
import { ptBR as appShell } from './app-shell.pt-br';

/** The text of the shell domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...appShell,
};

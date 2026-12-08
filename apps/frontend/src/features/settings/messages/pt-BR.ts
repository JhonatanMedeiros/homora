import type { en } from './en';
import { ptBR as settings } from './settings';
import { ptBR as appearance } from './appearance';
import { ptBR as account } from './account';
import { ptBR as onboarding } from './onboarding';
import { ptBR as capacity } from './capacity';
import { ptBR as devices } from './devices';

/** The text of the settings domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...settings,
  ...appearance,
  ...account,
  ...onboarding,
  ...devices,
  ...capacity,
};

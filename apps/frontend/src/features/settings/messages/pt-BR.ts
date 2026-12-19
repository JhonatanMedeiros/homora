import { ptBR as alertRestore } from './alert-restore.pt-br';
import type { en } from './en';
import { ptBR as settings } from './settings.pt-br';
import { ptBR as appearance } from './appearance.pt-br';
import { ptBR as account } from './account.pt-br';
import { ptBR as onboarding } from './onboarding.pt-br';
import { ptBR as capacity } from './capacity.pt-br';
import { ptBR as devices } from './devices.pt-br';
import { ptBR as tvSetup } from './tv-setup.pt-br';
import { ptBR as privacy } from './privacy.pt-br';
import { ptBR as personalization } from './personalization.pt-br';

/** The text of the settings domain in Brazilian Portuguese, with exactly the English keys. */
export const ptBR: Record<keyof typeof en, string> = {
  ...settings,
  ...appearance,
  ...account,
  ...onboarding,
  ...devices,
  ...capacity,
  ...alertRestore,
  ...tvSetup,
  ...personalization,
  ...privacy,
};

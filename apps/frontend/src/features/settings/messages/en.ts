import { en as alertRestore } from './alert-restore.en';
import { en as settings } from './settings.en';
import { en as appearance } from './appearance.en';
import { en as account } from './account.en';
import { en as onboarding } from './onboarding.en';
import { en as capacity } from './capacity.en';
import { en as devices } from './devices.en';
import { en as tvSetup } from './tv-setup.en';
import { en as privacy } from './privacy.en';
import { en as personalization } from './personalization.en';

/** The text of the settings domain in English, which defines its keys. */
export const en = {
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
} as const;

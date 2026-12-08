import { en as settings } from './settings';
import { en as appearance } from './appearance';
import { en as account } from './account';
import { en as onboarding } from './onboarding';
import { en as capacity } from './capacity';
import { en as devices } from './devices';

/** The text of the settings domain in English, which defines its keys. */
export const en = {
  ...settings,
  ...appearance,
  ...account,
  ...onboarding,
  ...devices,
  ...capacity,
} as const;

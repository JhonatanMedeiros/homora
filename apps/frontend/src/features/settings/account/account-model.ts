import { firstCharacter } from '@homora/utils';
import type { AccountProfile, AccountSession } from '@homora/contracts';

export type Profile = AccountProfile;
export type { AccountSession };

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => firstCharacter(part))
    .join('')
    .toLocaleUpperCase() || '?';

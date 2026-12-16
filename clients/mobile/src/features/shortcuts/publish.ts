import { homeScreen } from '../../../modules/home-screen';
import type { DeviceServiceStatus } from '@homora/device-contract';
import { loadShortcuts, saveShortcuts } from '../../data/shortcuts';
import { shortcutPlan } from './plan';

/** Hands the choice of one pairing to the launcher, which ignores it unless that pairing is in use. */
export function publishShortcuts(pairing: string, services?: readonly DeviceServiceStatus[]) {
  const chosen = loadShortcuts(pairing);
  const { kept, items } = shortcutPlan(chosen, services);
  if (kept.length !== chosen.length) saveShortcuts(pairing, kept);
  homeScreen?.setShortcuts(JSON.stringify({ pairing, items }));
}

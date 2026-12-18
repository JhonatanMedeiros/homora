import Constants from 'expo-constants';
import { apkInstaller } from '../../../modules/apk-installer';

let cleared = false;

/**
 * A release build drops APKs left in the private cache. Own builds never download, so they have
 * nothing to remove. The same `extra.release` flag decides whether the app looks for an update.
 */
export function clearStaleUpdateApks() {
  if (cleared || Constants.expoConfig?.extra?.release !== true) return;
  const installer = apkInstaller;
  if (!installer) return;
  try {
    installer.clearCachedApks();
    cleared = true;
  } catch (error) {
    console.warn(error);
  }
}

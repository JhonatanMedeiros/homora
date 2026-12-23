import { homeScreen } from '../../modules/home-screen';
import { saveFavorites } from './favorites';
import { saveShortcuts } from './shortcuts';
import { forgetReviewCredential } from './review-credential';

/** One failed step must not keep the others, nor the person from leaving a server. */
function attempt(step: () => void) {
  try {
    step();
  } catch (error) {
    console.warn(error);
  }
}

/**
 * Erases what the phone chose and kept for one pairing, besides the connection itself: it was
 * removed, its token replaced, or the server revoked it.
 */
export function forgetPairing(pairing: string) {
  attempt(() => saveFavorites(pairing, null));
  attempt(() => saveShortcuts(pairing, null));
  attempt(() => homeScreen?.removePairing(pairing));
  void forgetReviewCredential(pairing).catch(() => {});
}

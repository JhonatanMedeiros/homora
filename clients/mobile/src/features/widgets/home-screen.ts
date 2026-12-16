import { homeScreen } from '../../../modules/home-screen';
import type { Connection, FetchResult } from '../../data/api';
import { loadFavorites } from '../../data/favorites';
import { loadPreferences } from '../../data/preferences';
import { favoriteIds } from '../services/cards';
import { publishShortcuts } from '../shortcuts/publish';
import { homeAppearance, homeSnapshot, sharedSelection } from './snapshot';

/** The app keeps working when the home screen cannot be drawn. */
function attempt(step: () => void) {
  try {
    step();
  } catch (error) {
    console.warn('Could not update the home screen', error);
  }
}

export function showAppearance() {
  const { theme, discreet } = loadPreferences();
  attempt(() => homeScreen?.setAppearance(JSON.stringify(homeAppearance(theme, discreet))));
}

/** Tells which pairing is in use, which clears what the previous one showed. */
export function showPairing([active, ...others]: readonly Connection[]) {
  attempt(() => {
    homeScreen?.setPairing(active?.id ?? null);
    // The native side does this only once.
    if (active)
      homeScreen?.adoptSharedSelection(
        JSON.stringify({
          active: active.id,
          others: others.map(({ id }) => id),
          selection: sharedSelection(loadPreferences().widgets),
        }),
      );
    // Favorites and incidents do not wait for the server to answer.
    if (active && homeScreen && homeScreen.shortcutPairing() !== active.id)
      publishShortcuts(active.id);
  });
}

export function showOnHomeScreen(pairing: string, result: FetchResult) {
  attempt(() => {
    if (!result.ok) return homeScreen?.publishFailure(pairing, result.failure);
    const { services } = result.status;
    const favorites = favoriteIds(services, loadFavorites(pairing));
    homeScreen?.publish(JSON.stringify(homeSnapshot(pairing, result.status, favorites)));
    publishShortcuts(pairing, services);
  });
}

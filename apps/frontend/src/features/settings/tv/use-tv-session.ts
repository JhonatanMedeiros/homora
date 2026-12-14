import { useEffect, useState } from 'react';
import { pageProfile } from '@/features/workspace/tv/presets';
import type { TvProfile } from '@/features/workspace/tv/profile';
import {
  addProfile,
  isFull,
  replaceProfile,
  temporaryPrivacy,
} from '@/features/workspace/tv/store';
import { useTvStore } from '@/features/workspace/tv/use-tv-store';
import { t } from '@/i18n';
import { clearPresentedPage, presentedPage } from '@/lib/tv-route';

export type TvSessionState = { profile: TvProfile; saved: boolean };

/**
 * What is being presented. Changes to a saved profile are kept as they are made; a preset is a
 * draft until it is saved as a profile, so trying one never overwrites anything.
 */
export function useTvSession() {
  const access = useTvStore();
  const [session, setSession] = useState<TvSessionState | null>(null);
  // "Present on TV" skips the picker with a presentation that lives only as long as this view.
  const [page, setPage] = useState(presentedPage);
  useEffect(clearPresentedPage, []);
  // It waits for the stored profiles: what the preferred one leaves out applies from the start.
  if (page !== null && access.ready) {
    setPage(null);
    setSession({
      profile: {
        ...pageProfile(page, t('pages.present')),
        privacy: temporaryPrivacy(access.store),
      },
      saved: false,
    });
  }

  const change = (apply: (profile: TvProfile) => TvProfile) => {
    if (!session) return;
    const profile = apply(session.profile);
    setSession({ ...session, profile });
    if (session.saved) access.update((store) => replaceProfile(store, profile));
  };
  const save = () => {
    if (!session || !access.ready || isFull(access.store)) return;
    const added = addProfile(access.store, session.profile);
    access.update(() => added.store);
    setSession({
      profile: added.store.profiles.find((profile) => profile.id === added.id)!,
      saved: true,
    });
  };

  return {
    access,
    session,
    /** A page is about to be presented: the picker does not show in between. */
    pending: page !== null && !access.failed,
    change,
    save,
    start: (profile: TvProfile, saved: boolean) => setSession({ profile, saved }),
    leave: () => setSession(null),
  };
}

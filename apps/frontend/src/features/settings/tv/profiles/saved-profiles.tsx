import { useState } from 'react';
import {
  addProfile,
  deleteProfile,
  isFull,
  PROFILES_MAX,
  renameProfile,
  resetProfile,
} from '@/features/workspace/tv/store';
import type { TvProfile } from '@/features/workspace/tv/profiles/index';
import type { TvStoreAccess } from '@/features/workspace/tv/use-tv-store';
import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { downloadProfiles } from './download-profiles';
import { NameDialog } from './name-dialog';
import { ProfileCard, type ProfileAction } from './profile-card';

type Asking = { action: 'rename' | 'reset' | 'delete'; profile: TvProfile };

/** The profiles kept in this browser and what can be done with each. */
export function SavedProfiles({
  access,
  onStart,
}: {
  access: TvStoreAccess;
  onStart: (profile: TvProfile) => void;
}) {
  const [asking, setAsking] = useState<Asking | null>(null);
  const { store, update } = access;
  const close = () => setAsking(null);

  const act = (profile: TvProfile, action: ProfileAction) => {
    if (action === 'duplicate') update((now) => addProfile(now, profile).store);
    else if (action === 'export') downloadProfiles([profile], access.installationId!);
    else if (action === 'prefer')
      update((now) => ({ ...now, preferred: now.preferred === profile.id ? null : profile.id }));
    else setAsking({ action, profile });
  };
  // The preferred one comes first; nothing starts by itself.
  const profiles = [...store.profiles].sort(
    (a, b) => Number(b.id === store.preferred) - Number(a.id === store.preferred),
  );

  return (
    <>
      {profiles.length === 0 ? (
        <p className="text-muted-foreground">{t('tvSetup.profiles.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {profiles.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              preferred={profile.id === store.preferred}
              onStart={() => onStart(profile)}
              onAction={(action) => act(profile, action)}
            />
          ))}
        </ul>
      )}
      {isFull(store) && (
        <p className="text-sm text-muted-foreground">
          {t('tvSetup.profiles.full', { max: PROFILES_MAX })}
        </p>
      )}
      {asking?.action === 'rename' && (
        <NameDialog
          title={t('tvSetup.profiles.rename')}
          initial={asking.profile.name}
          onClose={close}
          onSubmit={(name) => {
            update((now) => renameProfile(now, asking.profile.id, name));
            close();
          }}
        />
      )}
      {(asking?.action === 'delete' || asking?.action === 'reset') && (
        <ConfirmDialog
          title={t(`tvSetup.profiles.${asking.action}Title`, { name: asking.profile.name })}
          description={t(`tvSetup.profiles.${asking.action}Hint`)}
          action={t(`tvSetup.profiles.${asking.action}`)}
          onClose={close}
          onConfirm={() => {
            const change = asking.action === 'delete' ? deleteProfile : resetProfile;
            update((now) => change(now, asking.profile.id));
            close();
          }}
        />
      )}
    </>
  );
}

import { useState } from 'react';
import type { ProfileChange, TvProfile } from '@/features/workspace/tv/profile';
import { TvPlayer } from '@/features/workspace/tv/tv-player';
import { TvSettingsDialog } from './tv-settings-dialog';

type Props = {
  profile: TvProfile;
  onChange: ProfileChange;
  onChooseProfile: () => void;
  onExit: () => void;
};

/** A presentation with its settings: rotation waits while they are open. */
export function TvSession({ profile, onChange, onChooseProfile, onExit }: Props) {
  const [settings, setSettings] = useState(false);
  return (
    <TvPlayer
      profile={profile}
      held={settings}
      onSettings={() => setSettings(true)}
      onExit={onExit}
    >
      {(presentation, cycle) => (
        <TvSettingsDialog
          open={settings}
          profile={profile}
          presentation={presentation}
          cycle={cycle}
          onChange={onChange}
          onClose={() => setSettings(false)}
          onChooseProfile={onChooseProfile}
        />
      )}
    </TvPlayer>
  );
}

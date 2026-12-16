import { useState } from 'react';
import type { ProfileChange, TvProfile } from '@/features/workspace/tv/profiles/index';
import { TvPlayer } from '@/features/workspace/tv/tv-player';
import type { TvScheduleNow } from '@/features/workspace/tv/scheduling/index';
import { QuickStartWarning } from './privacy/index';
import { TvSettingsDialog } from './tv-settings-dialog';

type Props = {
  profile: TvProfile;
  schedule: TvScheduleNow;
  onChange: ProfileChange;
  /** Present for a draft: keeps it as a new profile. */
  onSave?: () => void;
  onChooseProfile: () => void;
  onExit: () => void;
  /** A quick start skipped the picker, so the warning it carries comes along. */
  warn: boolean;
};

/** A presentation with its settings: rotation waits while they are open. */
export function TvSession({
  profile,
  schedule,
  onChange,
  onSave,
  onChooseProfile,
  onExit,
  warn,
}: Props) {
  const [settings, setSettings] = useState(false);
  const [warned, setWarned] = useState(false);
  return (
    <TvPlayer
      profile={profile}
      schedule={schedule}
      held={settings}
      onSettings={() => setSettings(true)}
      onExit={onExit}
      notice={warn && !warned && <QuickStartWarning onClose={() => setWarned(true)} />}
    >
      {(presentation, cycle) => (
        <TvSettingsDialog
          open={settings}
          profile={profile}
          presentation={presentation}
          cycle={cycle}
          onChange={onChange}
          onSave={onSave}
          onClose={() => setSettings(false)}
          onChooseProfile={onChooseProfile}
        />
      )}
    </TvPlayer>
  );
}

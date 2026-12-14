import type { ReactNode } from 'react';
import type { TvProfile } from './profile';
import { positionText } from './slide-title';
import { TvContent } from './tv-content';
import { TvBanner } from './tv-banner';
import { TvShell } from './tv-shell';
import { useIncidents } from './use-incidents';
import { usePixelShift } from './use-pixel-shift';
import { usePlayback } from './use-playback';
import { useRest } from './use-rest';
import type { TvScheduleNow } from './use-schedule';
import { useTvView, type TvPresentation } from './use-tv-view';

type Props = {
  profile: TvProfile;
  schedule: TvScheduleNow;
  /** Something else has the screen, such as the settings: rotation waits. */
  held: boolean;
  onSettings?: () => void;
  onExit: () => void;
  /** Something to tell before anything else, above the screen. */
  notice?: ReactNode;
  /** Drawn over the presentation, with what is being presented and how long a turn takes. */
  children?: (presentation: TvPresentation | null, cycle: number) => ReactNode;
};

const NONE: TvPresentation['slides'] = [];

export function TvPlayer(props: Props) {
  const { profile, schedule, held, onSettings, onExit, notice, children } = props;
  const { presentation, failed } = useTvView(profile);
  const shift = usePixelShift(profile.pixelShift);
  const incidents = useIncidents(profile, presentation, Boolean(schedule.inForce.quiet));
  const rest = useRest(schedule.inForce.rest);
  // An interruption or a rest holds the rotation and leaves the person's own pause as it was.
  const playback = usePlayback(
    presentation?.slides ?? NONE,
    held || incidents.takeover || rest.resting,
  );

  return (
    <>
      <TvShell
        dim={schedule.inForce.dim?.level}
        shift={shift}
        banner={
          <>
            {notice}
            {presentation && <TvBanner presentation={presentation} incidents={incidents} />}
          </>
        }
        onSettings={onSettings}
        onExit={onExit}
        rotation={
          playback.rotates
            ? {
                paused: playback.paused,
                onPrevious: playback.previous,
                onNext: playback.next,
                onTogglePause: playback.togglePause,
                onJump: playback.jump,
              }
            : undefined
        }
        position={positionText(playback, presentation?.slides.length ?? 0)}
      >
        <TvContent
          presentation={presentation}
          failed={failed}
          incidents={incidents}
          playback={playback}
          resting={rest.resting}
          onWake={rest.wake}
          next={schedule.next}
          onSettings={onSettings}
          onExit={onExit}
        />
      </TvShell>
      {children?.(presentation, playback.cycle)}
    </>
  );
}

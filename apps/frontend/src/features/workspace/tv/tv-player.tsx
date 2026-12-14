import type { ReactNode } from 'react';
import { NothingToShow, Waiting } from './player-states';
import type { TvProfile } from './profile';
import { TvScreen } from './screens/tv-screen';
import { IncidentTakeover } from './incident-views';
import { positionText, slideTitle } from './slide-title';
import { TvBanner } from './tv-banner';
import { TvShell } from './tv-shell';
import { TvSlide } from './tv-slide';
import { useIncidents } from './use-incidents';
import { usePlayback } from './use-playback';
import { useTvView, type TvPresentation } from './use-tv-view';

type Props = {
  profile: TvProfile;
  /** Something else has the screen, such as the settings: rotation waits. */
  held: boolean;
  onSettings?: () => void;
  onExit: () => void;
  /** Drawn over the presentation, with what is being presented and how long a turn takes. */
  children?: (presentation: TvPresentation | null, cycle: number) => ReactNode;
};

const NONE: TvPresentation['slides'] = [];

export function TvPlayer({ profile, held, onSettings, onExit, children }: Props) {
  const { presentation, failed } = useTvView(profile);
  const incidents = useIncidents(profile, presentation);
  // An interruption holds the rotation and leaves the person's own pause as it was.
  const playback = usePlayback(presentation?.slides ?? NONE, held || incidents.takeover);
  const { slide } = playback;

  const stage = () => {
    if (!presentation) return <Waiting failed={failed} />;
    if (incidents.takeover)
      return <IncidentTakeover incidents={incidents} presentation={presentation} />;
    if (!slide)
      return (
        <NothingToShow skipped={presentation.skipped} onSettings={onSettings} onExit={onExit} />
      );
    return (
      <TvSlide
        key={profile.overflow === 'scroll' ? `${slide.id}:${playback.turn}` : slide.id}
        title={slideTitle(slide.target)}
        updatedAt={presentation.updatedAt!}
        profile={profile}
        playback={playback}
        onMeasure={(measure) => playback.measure(slide.id, measure)}
      >
        <TvScreen {...presentation} target={slide.target} />
      </TvSlide>
    );
  };

  return (
    <>
      <TvShell
        banner={presentation && <TvBanner presentation={presentation} incidents={incidents} />}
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
        {stage()}
      </TvShell>
      {children?.(presentation, playback.cycle)}
    </>
  );
}

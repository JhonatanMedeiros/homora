import type { ReactNode } from 'react';
import { t } from '@/i18n';
import { NothingToShow, Waiting } from './player-states';
import { formatCycle } from './playback';
import type { TvProfile } from './profile';
import { TvScreen } from './screens/tv-screen';
import { slideTitle } from './slide-title';
import { TvShell } from './tv-shell';
import { TvSlide } from './tv-slide';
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
  const playback = usePlayback(presentation?.slides ?? NONE, held);
  const { slide } = playback;

  const stage = () => {
    if (!presentation) return <Waiting failed={failed} />;
    if (!slide)
      return (
        <NothingToShow skipped={presentation.skipped} onSettings={onSettings} onExit={onExit} />
      );
    return (
      <TvSlide
        key={profile.overflow === 'scroll' ? `${slide.id}:${playback.turn}` : slide.id}
        title={slideTitle(slide.target)}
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
        position={
          slide &&
          [
            slideTitle(slide.target),
            `${playback.index + 1}/${presentation!.slides.length}`,
            playback.pages > 1 && t('tv.page', { page: playback.page + 1, pages: playback.pages }),
            playback.rotates && t('tv.cycle', { time: formatCycle(playback.cycle) }),
          ]
            .filter(Boolean)
            .join(' · ')
        }
      >
        {stage()}
      </TvShell>
      {children?.(presentation, playback.cycle)}
    </>
  );
}

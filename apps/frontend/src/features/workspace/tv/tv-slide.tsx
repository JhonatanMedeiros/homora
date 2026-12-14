import type { ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import type { TvProfile } from './profile';
import { TvStage, type Measure } from './tv-stage';
import type { usePlayback } from './use-playback';

const ENTER: Record<TvProfile['transition'], string> = {
  fade: 'animate-[tv-fade_600ms_ease-out]',
  slide: 'animate-[tv-slide_500ms_ease-out]',
  instant: '',
};

type Props = {
  title: string;
  profile: TvProfile;
  playback: ReturnType<typeof usePlayback>;
  onMeasure: (measure: Measure) => void;
  children: ReactNode;
};

/** One screen: its title, the content laid out in the room left, and the time it has. */
export function TvSlide({ title, profile, playback, onMeasure, children }: Props) {
  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-4 motion-reduce:animate-none',
        ENTER[profile.transition],
      )}
    >
      <h1 className="text-2xl">{title}</h1>
      <TvStage
        overflow={profile.overflow}
        page={playback.page}
        seconds={playback.seconds}
        running={playback.running}
        onMeasure={onMeasure}
      >
        {children}
      </TvStage>
      {playback.rotates && (
        <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-muted">
          <div
            key={playback.key}
            className="h-full origin-left bg-primary motion-reduce:hidden"
            style={{
              animation: `tv-progress ${playback.seconds}s linear both`,
              animationPlayState: playback.running ? 'running' : 'paused',
            }}
          />
        </div>
      )}
    </div>
  );
}

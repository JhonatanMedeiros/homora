import type { ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { formatShortDateTime, formatTime, t } from '@/i18n/index';
import type { TvProfile } from '../profiles/index';
import type { Change } from '../scheduling/index';
import { TvStage, type Measure } from './tv-stage';
import type { usePlayback } from '../playback/index';

const ENTER: Record<TvProfile['transition'], string> = {
  fade: 'animate-[tv-fade_600ms_ease-out]',
  slide: 'animate-[tv-slide_500ms_ease-out]',
  instant: '',
};

type Props = {
  title: string;
  /** When the figures on screen were read. */
  updatedAt: number;
  /** The next scheduled change, made visible ahead of time. */
  next: Change | null;
  profile: TvProfile;
  playback: ReturnType<typeof usePlayback>;
  onMeasure: (measure: Measure) => void;
  children: ReactNode;
};

/** One screen: its title, the content laid out in the room left, and the time it has. */
export function TvSlide({ title, updatedAt, next, profile, playback, onMeasure, children }: Props) {
  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-4 motion-reduce:animate-none',
        ENTER[profile.transition],
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h1 className="text-2xl">{title}</h1>
        <p className="text-sm text-muted-foreground tabular-nums">
          {t('tv.updated', { time: formatTime(updatedAt) })}
          {next && ` · ${t('tv.next.change', { time: formatShortDateTime(next.at) })}`}
        </p>
      </div>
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

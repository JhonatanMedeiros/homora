import { usePageAppearance } from '@/lib/page-appearance-scope';
import { IncidentTakeover } from '../incident-views';
import { NothingToShow, Waiting } from '../playback/index';
import { RestScreen } from '../screens/rest-screen';
import { TvScreen } from '../screens/tv-screen';
import type { Change } from '../scheduling/index';
import { slideTitle } from './slide-title';
import { TvSlide } from './tv-slide';
import type { TvIncidentsNow } from '../data/index';
import type { usePlayback } from '../playback/index';
import type { TvPresentation } from '../use-tv-view';

type Props = {
  presentation: TvPresentation | null;
  failed: boolean;
  incidents: TvIncidentsNow;
  playback: ReturnType<typeof usePlayback>;
  resting: boolean;
  onWake: () => void;
  next: Change | null;
  onSettings?: () => void;
  onExit: () => void;
};

/**
 * What takes the screen now. Reading the figures comes first, then an interruption, then a rest,
 * and only then the playlist.
 */
export function TvContent(props: Props) {
  const { presentation, incidents, playback } = props;
  // A page slide wears that page's look; interruptions and other screens use the installation's.
  const shown = presentation && !incidents.takeover && !props.resting ? playback.slide : null;
  usePageAppearance(shown && 'page' in shown.target ? shown.target.page.id : null);
  if (!presentation) return <Waiting failed={props.failed} />;
  if (incidents.takeover)
    return <IncidentTakeover incidents={incidents} presentation={presentation} />;
  if (props.resting) return <RestScreen presentation={presentation} onWake={props.onWake} />;
  const { slide } = playback;
  if (!slide)
    return (
      <NothingToShow
        skipped={presentation.skipped}
        onSettings={props.onSettings}
        onExit={props.onExit}
      />
    );
  const { profile } = presentation;
  return (
    <TvSlide
      key={profile.overflow === 'scroll' ? `${slide.id}:${playback.turn}` : slide.id}
      title={slideTitle(slide.target)}
      updatedAt={presentation.updatedAt!}
      next={props.next}
      profile={profile}
      playback={playback}
      onMeasure={(measure) => playback.measure(slide.id, measure)}
    >
      <TvScreen {...presentation} target={slide.target} />
    </TvSlide>
  );
}

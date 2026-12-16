import { IncidentBanner } from './incident-views';
import { LinkStatus } from './link-status';
import type { TvIncidentsNow } from './use-incidents';
import type { TvPresentation } from './use-tv-view';
import { useWakeLock } from './presentation/index';

/** Everything announced above the screen. */
export function TvBanner({
  presentation,
  incidents,
}: {
  presentation: TvPresentation;
  incidents: TvIncidentsNow;
}) {
  const wakeLock = useWakeLock(presentation.profile.keepAwake);
  return (
    <>
      <LinkStatus presentation={presentation} wakeLock={wakeLock} />
      <IncidentBanner incidents={incidents} now={presentation.now} />
    </>
  );
}

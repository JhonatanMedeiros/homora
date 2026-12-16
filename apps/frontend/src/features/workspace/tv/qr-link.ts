import type { Alert } from './data/index';
import { allows, type TvView } from './profiles/index';
import type { TvProfile } from './profiles/index';

/**
 * The page of the service behind an alert, to open on a phone that signs in as usual. Only the
 * address of this installation and the service's number: no token and nothing else. None when the
 * profile hides addresses or the service, or there is no card to open.
 */
export function incidentLink(
  alert: Alert,
  view: TvView,
  profile: TvProfile,
  origin: string,
): string | null {
  if (!profile.incidents.qr || !allows(profile.privacy, 'addresses')) return null;
  const monitor = view.monitors.find((item) => item.id === alert.monitorId);
  return monitor?.kind === 'service' ? `${origin}/services/${monitor.id}` : null;
}

import type { AlertIncident, PageView, PageWidget, ServiceGroup } from '@homora/contracts';
import type { Maintenance, Probe, Service, ServiceStatus, StatusOverview } from '@homora/shared';

/** What the server said, as read. Screens never see this: they get the privacy projection. */
export type TvSource = {
  services: Service[];
  groups: ServiceGroup[];
  pages: PageView[];
  statuses: Record<number, ServiceStatus>;
  overview: StatusOverview | null;
  probes: Probe[] | null;
  maintenance: Maintenance[] | null;
  /** Open incidents, automatic and reported; null while they cannot be read. */
  incidents: AlertIncident[] | null;
  widgets: PageWidget[] | null;
};

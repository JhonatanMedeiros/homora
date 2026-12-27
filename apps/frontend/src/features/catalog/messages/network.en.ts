/** The text of the Network page, one topic for each of its views. */
import { en as devices } from './devices.en';
import { en as house } from './house.en';
import { en as networkDashboard } from './network-dashboard.en';
import { en as networkEvents } from './network-events.en';
import { en as networkGuide } from './network-guide.en';
import { en as topology } from './topology.en';
import { en as traffic } from './traffic.en';
import { en as wifi } from './wifi.en';

export const en = {
  ...devices,
  ...house,
  ...networkDashboard,
  ...networkEvents,
  ...networkGuide,
  ...topology,
  ...traffic,
  ...wifi,
} as const;

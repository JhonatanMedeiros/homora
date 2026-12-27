import { ptBR as devices } from './devices.pt-br';
import { ptBR as house } from './house.pt-br';
import { ptBR as networkDashboard } from './network-dashboard.pt-br';
import { ptBR as networkEvents } from './network-events.pt-br';
import { ptBR as networkGuide } from './network-guide.pt-br';
import { ptBR as topology } from './topology.pt-br';
import { ptBR as traffic } from './traffic.pt-br';
import { ptBR as wifi } from './wifi.pt-br';

export const ptBR = {
  ...devices,
  ...house,
  ...networkDashboard,
  ...networkEvents,
  ...networkGuide,
  ...topology,
  ...traffic,
  ...wifi,
};

import type { ScenarioBuilder, ScenarioId } from '../types';
import { buildAdvancedHomelab } from './advanced-homelab';
import { buildEmptyDashboard } from './empty-dashboard';
import { buildHomeStarter } from './home-starter';
import { buildIncidentSimulation } from './incident-simulation';
import { buildMediaServer } from './media-server';
import { buildMonitoringScenario } from './monitoring';

export const SCENARIO_BUILDERS: Record<ScenarioId, ScenarioBuilder> = {
  'home-starter': buildHomeStarter,
  'media-server': buildMediaServer,
  'advanced-homelab': buildAdvancedHomelab,
  'incident-simulation': buildIncidentSimulation,
  monitoring: buildMonitoringScenario,
  'empty-dashboard': buildEmptyDashboard,
};

export type ScenarioMeta = {
  id: ScenarioId;
  /** Distinct ID namespace block (1000..6000) so IDs never overlap across scenarios. */
  idBlock: number;
};

export const SCENARIO_CATALOG: readonly ScenarioMeta[] = [
  { id: 'home-starter', idBlock: 1000 },
  { id: 'media-server', idBlock: 2000 },
  { id: 'advanced-homelab', idBlock: 3000 },
  { id: 'incident-simulation', idBlock: 4000 },
  { id: 'monitoring', idBlock: 5000 },
  { id: 'empty-dashboard', idBlock: 6000 },
];

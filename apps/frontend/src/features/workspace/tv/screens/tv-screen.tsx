import type { ComponentType } from 'react';
import type { ScreenId } from '../profiles/index';
import type { Slide } from '../slides/index';
import { AmbientScreen } from './ambient-screen';
import { IncidentsScreen } from './incidents-screen';
import { InfrastructureScreen, MapScreen } from './infrastructure-screen';
import { MaintenanceScreen } from './maintenance-screen';
import { MonitoringScreen } from './monitoring-screen';
import { OverviewScreen } from './overview-screen';
import { PageScreen } from './page-screen';
import type { ScreenProps } from './screen-props';
import { ServiceList } from './services-screen';

function ServicesScreen({ view }: ScreenProps) {
  return <ServiceList monitors={view.monitors.filter((monitor) => monitor.kind === 'service')} />;
}

const SCREENS: Record<ScreenId, ComponentType<ScreenProps>> = {
  overview: OverviewScreen,
  services: ServicesScreen,
  monitoring: MonitoringScreen,
  incidents: IncidentsScreen,
  infrastructure: InfrastructureScreen,
  map: MapScreen,
  maintenance: MaintenanceScreen,
  ambient: AmbientScreen,
};

export function TvScreen({ target, ...props }: ScreenProps & { target: Slide['target'] }) {
  if ('page' in target) return <PageScreen {...props} pageId={target.page.id} />;
  const Screen = SCREENS[target.screen];
  return <Screen {...props} />;
}

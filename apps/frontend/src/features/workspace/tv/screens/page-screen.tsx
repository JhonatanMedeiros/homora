import { TvWidget } from './page-widget';
import { headline } from './health';
import { IncidentsScreen } from './incidents-screen';
import { MaintenanceScreen } from './maintenance-screen';
import { Panel } from './parts';
import type { ScreenProps } from './screen-props';
import { ServiceList } from './services-screen';
import { ofPage } from './page-view';

/** One page of the Home: its health, the widgets the profile allows, then its services. */
export function PageScreen({ pageId, ...props }: ScreenProps & { pageId: number }) {
  const view = ofPage(props.view, pageId);
  const widgets = props.widgets
    .filter((widget) => widget.pageId === pageId)
    .sort((a, b) => a.position - b.position);
  return (
    <>
      <Panel>
        <p className="text-2xl font-semibold text-balance">{headline(view, props.stale)}</p>
      </Panel>
      {view.incidents !== null && view.incidents.length > 0 && (
        <IncidentsScreen {...props} view={view} />
      )}
      {view.maintenance !== null && view.maintenance.length > 0 && (
        <MaintenanceScreen {...props} view={view} />
      )}
      {widgets.map((widget) => (
        <TvWidget
          key={widget.id}
          widget={widget}
          privacy={props.profile.privacy}
          reading={props.readings[widget.id]}
        />
      ))}
      <ServiceList monitors={view.monitors} />
    </>
  );
}

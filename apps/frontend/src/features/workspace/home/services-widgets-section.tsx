import { PageWidgetList } from '@/features/workspace/widgets/page-widgets';
import { WidgetStatusFilterContext } from '@/features/workspace/widgets/widget-status-filter';
import { WidgetsSection } from '@/features/workspace/widgets-section';
import type { ServicesScreen } from './use-services-screen';

/** The page's widgets above the groups, folded away when there are none to show. */
export function ServicesWidgetsSection({ screen }: { screen: ServicesScreen }) {
  const { hostView, widgetsInRail, hasWidgets, setStatusFilter, widgetsOpen, setWidgetsOpen } =
    screen;
  const { widgets, mobile, organizing, awaitingWidgets } = screen;
  if (hostView || widgetsInRail || !hasWidgets || awaitingWidgets) return null;
  return (
    <WidgetStatusFilterContext.Provider value={setStatusFilter}>
      <WidgetsSection
        open={widgetsOpen}
        onOpenChange={setWidgetsOpen}
        count={widgets.current.length}
      >
        <PageWidgetList widgets={widgets} showAdd={!mobile || organizing} />
      </WidgetsSection>
    </WidgetStatusFilterContext.Provider>
  );
}

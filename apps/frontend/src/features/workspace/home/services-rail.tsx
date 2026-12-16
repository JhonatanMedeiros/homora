import type { ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { HomeSidebar } from '@/features/workspace/home/home-sidebar';
import { ServicePanel } from '@/features/workspace/home/service-panel';
import { PageWidgetList } from '@/features/workspace/widgets/page-widgets';
import { WidgetStatusFilterContext } from '@/features/workspace/widgets/widget-status-filter';
import { t } from '@/i18n';
import type { ServicesScreen } from './use-services-screen';

/** The wide layout: a sidebar, the page and, when something is selected, a side panel. */
export function ServicesRail({ screen, body }: { screen: ServicesScreen; body: ReactNode }) {
  const { data, navigate, hostData, health, browse, categories, setArrange, organizing } = screen;
  const { widgetRail, setWidgetRail, panelled, widgets, panelService, widgetsFirst } = screen;
  const { selectedService, detailsOf, probeIds, details, widgetsInRail, activePageId } = screen;
  const { setStatusFilter } = screen;
  return (
    <div
      className={cn(
        'grid grid-cols-[13rem_minmax(0,1fr)] gap-6',
        panelled && 'grid-cols-[13rem_minmax(0,1fr)_19rem]',
      )}
    >
      <HomeSidebar
        data={data}
        hostData={hostData}
        health={health}
        browse={browse}
        categories={categories.filter((name): name is string => typeof name === 'string')}
        onShowHosts={() => setArrange('host')}
        onProbes={() => navigate('/manage/probes')}
        organizing={organizing}
        widgets={
          panelled ? { shown: widgetRail, onToggle: () => setWidgetRail(!widgetRail) } : undefined
        }
      />
      {body}
      {widgets.dialogs}
      {panelled && (
        <ServicePanel
          windows={health.summary.windows}
          details={
            panelService && !(widgetsFirst && !selectedService) ? detailsOf(panelService) : null
          }
          onSelect={(id) => (probeIds.has(id) ? navigate('/manage/probes') : details.open(id))}
          onReviewProposals={() => navigate('/manage/agents')}
          showDetails={!widgetsFirst || selectedService !== null}
          onBack={widgetsFirst && selectedService ? details.close : undefined}
          top={
            widgetsInRail && activePageId > 0 && !(widgetsFirst && selectedService) ? (
              <aside aria-label={t('pageWidgets.title')} className="min-w-0 empty:hidden">
                <WidgetStatusFilterContext.Provider value={setStatusFilter}>
                  <PageWidgetList widgets={widgets} layout="rail" />
                </WidgetStatusFilterContext.Provider>
              </aside>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

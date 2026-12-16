import { WidgetErrorBoundary } from '@/features/workspace/widgets/widget-error-boundary';
import type { ReactNode } from 'react';
import { HostImpactBanner } from '@/features/topology/host-impact-banner';
import { OrganizePanel } from '@/features/workspace/organize/index';
import { TopBar } from '@/features/workspace/widgets/top-bar/index';
import { OrganizeToggle, ServiceViewToolbar } from '@/features/workspace/service-view-toolbar';
import type { ComponentProps } from 'react';
import { t } from '@/i18n';

type ToolbarProps = ComponentProps<typeof ServiceViewToolbar> & {
  showHostSuggestions: boolean;
  onHostSuggestions: () => void;
};

type Props = {
  organizing: boolean;
  topBar: boolean;
  /** Phones: the state filter and the view toolbar live in the options sheet instead. */
  compact?: boolean;
  /** State filter, on the left of the view toolbar. */
  stateFilter?: ReactNode;
  serviceCount: number;
  toolbar: ToolbarProps;
  showImpact: boolean;
  impact: ComponentProps<typeof HostImpactBanner>;
  groupEditor: ComponentProps<typeof OrganizePanel>;
  /** Organizing while "Problems first" reorders the view: say that the order shown differs. */
  savedOrderNote?: boolean;
};

/** Dashboard summary and its view/organize controls. */
export function ServiceDashboardHeader({
  organizing,
  topBar,
  compact = false,
  stateFilter,
  serviceCount,
  toolbar,
  showImpact,
  impact,
  groupEditor,
  savedOrderNote = false,
}: Props) {
  return (
    <>
      {!organizing && topBar && (
        <WidgetErrorBoundary>
          <TopBar />
        </WidgetErrorBoundary>
      )}
      {compact ? (
        <h1 className="sr-only">{t('nav.services')}</h1>
      ) : (
        <div className="flex flex-col gap-3">
          {stateFilter && <h1 className="text-2xl">{t('nav.services')}</h1>}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {stateFilter ?? <h1 className="text-2xl">{t('nav.services')}</h1>}
            {serviceCount > 0 ? (
              <ServiceViewToolbar {...toolbar} />
            ) : (
              // Nothing to arrange yet, but groups and the first services are made in Organize.
              toolbar.onToggleOrganizing && (
                <OrganizeToggle
                  organizing={toolbar.organizing}
                  onToggle={toolbar.onToggleOrganizing}
                />
              )
            )}
          </div>
        </div>
      )}
      {showImpact && <HostImpactBanner {...impact} />}
      {organizing && <OrganizePanel {...groupEditor} />}
      {savedOrderNote && (
        <p className="text-sm text-muted-foreground">{t('organize.savedOrder')}</p>
      )}
    </>
  );
}

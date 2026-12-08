import { useCallback, type ComponentProps } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { WidgetStatusFilterContext } from '../widgets/widget-status-filter';
import type { StatusFilter } from '../status-filter-model';
import type { BrowseState } from '../use-browse-state';
import { SummaryBoard } from '../summary/summary-board';

/** The widget grid of the Summary; a status chosen in a widget filters the Services view. */
export function HomeSummary({
  browse,
  navigate,
  ...board
}: Omit<ComponentProps<typeof SummaryBoard>, 'phone'> & {
  browse: BrowseState;
  navigate: (path: string) => void;
}) {
  const mobile = useIsMobile();
  const filterByStatus = useCallback(
    (filter: StatusFilter) => {
      browse.setStatusFilter(filter);
      navigate('/services');
    },
    [browse, navigate],
  );
  return (
    <WidgetStatusFilterContext.Provider value={filterByStatus}>
      <SummaryBoard {...board} phone={mobile} />
    </WidgetStatusFilterContext.Provider>
  );
}

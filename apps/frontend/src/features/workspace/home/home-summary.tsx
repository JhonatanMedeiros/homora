import type { ComponentProps } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { WidgetStatusFilterContext } from '../widgets/widget-status-filter';
import type { StatusFilter } from '../status-filter-model';
import { SummaryBoard } from '../summary/summary-board';

/** The widget grid of the Summary; a status chosen in a widget filters the Services view. */
export function HomeSummary({
  filterByStatus,
  ...board
}: Omit<ComponentProps<typeof SummaryBoard>, 'phone'> & {
  filterByStatus: (filter: StatusFilter) => void;
}) {
  const mobile = useIsMobile();
  return (
    <WidgetStatusFilterContext.Provider value={filterByStatus}>
      <SummaryBoard {...board} phone={mobile} />
    </WidgetStatusFilterContext.Provider>
  );
}

import { resolveWidget } from '@homora/integrations';
import { MAX_WIDGETS_PER_PAGE } from '@homora/shared';
import { isSummaryWidgetType, summaryOptions } from '@homora/widgets/summary';
import { tOr } from '@/i18n/index';
import { getWidgetUI } from '@/lib/widget-ui';
import type { PageWidget } from './use-page-widget-data';

/** The name given to a widget, or the one its kind goes by. */
export const widgetName = (item: PageWidget) => {
  const ui = getWidgetUI(item.type);
  return item.name || (ui ? tOr(ui.name, ui.name) : item.type);
};

/** Whether one of the Summary's own widgets has anything to choose. */
export const hasSummaryOptions = (item: PageWidget) =>
  isSummaryWidgetType(item.type) &&
  (summaryOptions[item.type].length > 0 || (resolveWidget(item.type)?.fields.length ?? 0) > 0);

/** A widget that hides itself after a date, and the date has passed. */
export const isExpiredWidget = (item: PageWidget, now: Date) =>
  item.version === 1 && (getWidgetUI(item.type)?.isHidden?.(item.config, now) ?? false);

/** The widgets a view draws: the Summary's own are left out of every other view. */
export const visibleWidgets = (onPage: PageWidget[], summary: boolean) =>
  summary ? onPage : onPage.filter((item) => !resolveWidget(item.type)?.summaryOnly);

/** A page holds a limited number of widgets. */
export const isPageFull = (count: number) => count >= MAX_WIDGETS_PER_PAGE;

import type { ReactNode } from 'react';
import {
  isSummaryWidgetType,
  summaryWidgets,
  type SummaryConfig,
  shownFields,
} from '@homora/widgets/summary';
import { HealthFigures } from '@/features/monitoring/health-figures';
import type { StatusFilter } from '@/features/workspace/filters/index';
import { scopedHealth, type Scoped, type ScopeSources } from '@/features/workspace/summary/scope';
import { t, type MessageKey } from '@/i18n';

import { Empty, Labelled } from './summary-empty';
import { summaryRenderers } from './summary-renderers';
/** What one of the Summary's own widgets shows. */
export type SummaryView = {
  title: string;
  node: ReactNode;
  /** Nothing to show and nothing to set up: left out of the page unless it is being arranged. */
  absent?: boolean;
  /** The most rows the widget needs right now, so that having little to say leaves no void. */
  rows?: number;
  /** Grows to show all of its content instead of scrolling: what must be seen at a glance. */
  fit?: boolean;
};

export type Context = ScopeSources & {
  range: Parameters<typeof HealthFigures>[0]['range'];
  pending: number;
  /** False hides the Capacity widget until a source is configured (still shown while arranging). */
  hasCapacity?: boolean;
  openService: (id: number) => void;
  openEntry: (id: number) => void;
  navigate: (path: string) => void;
  showState: (filter: StatusFilter) => void;
  showHost: (item: { connectionId: number; node: string }) => void;
};

export type SummaryWidget = { type: string; name: string; config: unknown };
export type SummaryContent = (widget: SummaryWidget) => SummaryView;

/**
 * What the Summary's own widgets show. Each is made only when asked for, so a widget that is not on
 * the page costs nothing, and widgets with the same scope share one reading of health.
 */
export function summaryContent(context: Context): SummaryContent {
  const scopes = new Map<string, Scoped>();
  const scopeOf = (config: SummaryConfig) => {
    const key = JSON.stringify([config.groups ?? [], config.pages ?? []]);
    const found = scopes.get(key) ?? scopedHealth(context, config);
    scopes.set(key, found);
    return found;
  };
  return ({ type, name, config: stored }) => {
    // A newer widget, or settings this version cannot read: say so instead of leaving it out.
    if (!isSummaryWidgetType(type))
      return {
        title: name || type,
        node: <Empty title={name || type} text={t('summarygrid.unsupported')} />,
      };
    const config = summaryWidgets[type].parseConfig(stored);
    const title = t(`summaryWidgets.${type.slice('summary-'.length)}` as MessageKey);
    if (!config)
      return {
        title: name || title,
        node: <Empty title={name || title} text={t('summarygrid.unreadableSettings')} />,
      };
    const scope = scopeOf(config);
    const names = [...(config.groups ?? []), ...(config.pages ?? []), ...(config.probes ?? [])];
    const label = [name, names.join(', ')].filter(Boolean).join(' · ');
    const view =
      scope.scoped && scope.services.length === 0
        ? {
            title,
            rows: 2,
            node: <Empty title={title} text={t('summarygrid.emptyScope')} />,
          }
        : summaryRenderers[type]({ ...context, ...scope, config, shows: shownFields(config) });
    return {
      ...view,
      title: name || view.title,
      node: label ? <Labelled label={label}>{view.node}</Labelled> : view.node,
    };
  };
}

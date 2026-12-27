import type { DeviceStatus } from '@homora/device-contract';
import type { MessageKey, Translate } from '../../i18n/messages.ts';

/** The widgets on the home screen and what each one chose, in words. Pure. */

export const WIDGET_KINDS = ['services', 'summary', 'compact', 'single', 'network'] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];

export type PlacedWidget = {
  id: number;
  kind: WidgetKind;
  selection: { scope?: string; id?: number; ids?: number[] } | null;
};

export const KIND_LABELS: Record<WidgetKind, MessageKey> = {
  services: 'widgetServices',
  summary: 'widgetSummary',
  compact: 'widgetCompact',
  single: 'widgetSingle',
  network: 'widgetNetwork',
};

/** The network widget always shows the same summary, so it has nothing to choose. */
export const isConfigurable = (kind: WidgetKind) => kind !== 'network';

export function readPlaced(text: string): PlacedWidget[] {
  const list = JSON.parse(text) as PlacedWidget[];
  return list.filter((widget) => WIDGET_KINDS.includes(widget.kind)).sort((a, b) => a.id - b.id);
}

export function selectionText(
  { kind, selection }: PlacedWidget,
  status: DeviceStatus | null,
  t: Translate,
): string {
  if (kind === 'network') return t('widgetNetworkShows');
  if (selection?.scope === 'favorites') return t('filterFavorites');
  if (selection?.scope === 'services')
    return t('widgetChosen', { count: selection.ids?.length ?? 0 });
  if (selection?.scope === 'group') {
    // Without a status the choice cannot be looked up, which says nothing about whether it holds.
    if (!status) return t('widgetSomeGroup');
    const group = status?.groups.find((item) => item.id === selection.id);
    return group ? t('widgetGroup', { name: group.name }) : t('widgetInvalid');
  }
  if (selection?.scope === 'service') {
    if (!status) return t('widgetSomeService');
    const service = status?.services.find((item) => item.id === selection.id);
    return service ? service.name : t('widgetInvalid');
  }
  return kind === 'single' ? t('widgetUnset') : t('widgetAll');
}

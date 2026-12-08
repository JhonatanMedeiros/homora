import { resolveWidget } from '@homora/integrations';
import type { SummaryDesktopItem, SummaryPhoneItem } from '@homora/shared';
import type { usePageWidgets } from '@/features/workspace/widgets/use-page-widgets';
import { resolveDesktop, resolvePhone } from './model';
import type { SummaryContent } from './summary-content';
import type { GridEntry } from './use-summary-grid';

type Widgets = ReturnType<typeof usePageWidgets>;

/** The places widgets take, saved or being edited, with the page's widgets filled in around them. */
export function resolveItems(
  source: (SummaryDesktopItem | SummaryPhoneItem)[] | null,
  phone: boolean,
  current: Widgets['current'],
) {
  return phone
    ? resolvePhone(source as SummaryPhoneItem[] | null, current)
    : resolveDesktop(source as SummaryDesktopItem[] | null, current);
}

/** The cards the grid draws: the Summary's own widgets and the page's, minus what is hidden. */
export function summaryEntries({
  items,
  widgets,
  content,
  editing,
  phone,
  onRemove,
}: {
  items: { widgetId: number; width?: number }[];
  widgets: Widgets;
  content: SummaryContent | null;
  editing: boolean;
  phone: boolean;
  onRemove: (id: number) => void;
}): GridEntry[] {
  const byId = new Map(widgets.current.map((widget) => [widget.id, widget]));
  return items.flatMap((item): GridEntry[] => {
    const widget = byId.get(item.widgetId);
    if (!widget) return [];
    const base = { id: widget.id, type: widget.type, onRemove: () => onRemove(widget.id) };
    const edit = widget.version === 1 ? () => widgets.edit(widget) : undefined;
    if (resolveWidget(widget.type)?.summaryOnly) {
      const view = content?.(widget);
      if (!view || (view.absent && !editing)) return [];
      const { title, node, rows, fit } = view;
      return [
        {
          ...base,
          title,
          node,
          rows,
          fit,
          onEdit: widgets.hasOptions(widget) ? edit : undefined,
        },
      ];
    }
    if (!editing && !widgets.showHidden && widgets.isExpired(widget)) return [];
    const width = 'width' in item ? (item.width as number) : 12;
    return [
      {
        ...base,
        title: widgets.nameOf(widget),
        node: (
          <div role="list" className="flex min-h-0 flex-1 flex-col">
            {widgets.card(widget, 0, !phone && width >= 6)}
          </div>
        ),
        onEdit: edit,
      },
    ];
  });
}

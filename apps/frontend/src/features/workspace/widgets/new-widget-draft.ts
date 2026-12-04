import { type WidgetDraft } from './page-widget-dialog';
import { listWidgetUI } from '@/lib/widget-ui';

export function newWidgetDraft(pageId: number): WidgetDraft {
  const [type, ui] = listWidgetUI().find(([, entry]) => entry.category !== 'overview')!;
  return {
    id: null,
    pageId,
    type,
    name: '',
    config: ui.defaultConfig,
    connectionId: null,
    size: 'normal',
  };
}

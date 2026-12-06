import { pageWidgets } from '@homora/contracts';
import { api } from '@/lib/api-client';
import type { WidgetDraft } from './page-widget-dialog';

type Body = Omit<WidgetDraft, 'id'>;

export const removePageWidget = (id: number) =>
  api.request(pageWidgets.remove, { params: { id: String(id) } });

/** Updates a widget that is stored, or creates one that is not yet. */
export const savePageWidget = (id: number | null, body: Body) =>
  id === null
    ? api.request(pageWidgets.create, { body })
    : api.request(pageWidgets.update, { params: { id: String(id) }, body });

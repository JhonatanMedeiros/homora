import { toast } from 'sonner';
import { useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import {
  connectionCall,
  type Connection,
  type IntegrationWidget,
} from '@/features/integrations/connections/index';
import { integrations, services } from '@homora/contracts';
import { t } from '@/i18n';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { readConnection } from '@/lib/connection-reading';

export type WidgetFormState = {
  id: number | null;
  name: string;
  connection: string;
  card: string;
  hidden: string[];
};

type Options = {
  items: Connection[] | null;
  setWidgets: Dispatch<SetStateAction<IntegrationWidget[]>>;
  setBusy: (busy: boolean) => void;
  setMessage: (message: string) => void;
  /** Reads the connections and their widgets again. */
  load: () => Promise<void>;
};

/** The widgets tab of Integrations: the widget form, a widget's reading and removing one. */
export function useIntegrationWidgets({ items, setWidgets, setBusy, setMessage, load }: Options) {
  const [widgetForm, setWidgetForm] = useState<WidgetFormState | null>(null);
  // Without the card list, a widget simply cannot be linked to a card from here.
  const cardQuery = useApiQuery(services.list);
  const cards = useMemo(
    () => (cardQuery.data ?? []).map(({ id, name }) => ({ id, name })),
    [cardQuery.data],
  );
  const [widgetResult, setWidgetResult] = useState<{ id: number; data: unknown } | null>(null);
  const [removingWidget, setRemovingWidget] = useState<IntegrationWidget | null>(null);

  const newWidget = () =>
    setWidgetForm({
      id: null,
      name: '',
      connection: String(items?.[0]?.id ?? ''),
      card: '',
      hidden: [],
    });
  const editWidget = (widget: IntegrationWidget) =>
    setWidgetForm({
      id: widget.id,
      name: widget.name,
      connection: String(widget.integrationId),
      card: widget.serviceId ? String(widget.serviceId) : '',
      hidden: widget.hiddenFields,
    });
  async function saveWidget(event: FormEvent) {
    event.preventDefault();
    if (!widgetForm) return;
    const wasNew = widgetForm.id === null;
    setBusy(true);
    setMessage('');
    try {
      if (widgetForm.id === null) {
        await connectionCall(
          api.request(integrations.createWidget, {
            body: {
              integrationId: Number(widgetForm.connection),
              name: widgetForm.name,
              ...(widgetForm.hidden.length > 0 ? { hiddenFields: widgetForm.hidden } : {}),
              ...(widgetForm.card ? { serviceId: Number(widgetForm.card) } : {}),
            },
          }),
        );
      } else {
        await connectionCall(
          api.request(integrations.updateWidget, {
            params: { id: widgetForm.id },
            body: {
              name: widgetForm.name.trim(),
              serviceId: widgetForm.card ? Number(widgetForm.card) : null,
              hiddenFields: widgetForm.hidden,
            },
          }),
        );
      }
      setWidgetForm(null);
      await load();
      toast.success(wasNew ? t('widgets.created') : t('widgets.updated'));
    } catch (error) {
      const failure =
        error instanceof Error
          ? error.message
          : wasNew
            ? t('widgets.createFailed')
            : t('widgets.updateFailed');
      toast.error(failure);
      setMessage(failure);
    } finally {
      setBusy(false);
    }
  }
  async function removeWidget(widget: IntegrationWidget) {
    setBusy(true);
    setMessage('');
    try {
      await connectionCall(api.request(integrations.removeWidget, { params: { id: widget.id } }));
      setWidgets((current) => current.filter((item) => item.id !== widget.id));
      if (widgetResult?.id === widget.id) setWidgetResult(null);
      toast.success(t('widgets.removed'));
    } catch (error) {
      const failure = error instanceof Error ? error.message : t('widgets.removeFailed');
      setMessage(failure);
      toast.error(failure);
    } finally {
      setBusy(false);
    }
  }
  async function queryWidget(widget: IntegrationWidget) {
    setBusy(true);
    setMessage('');
    try {
      const response = await connectionCall(readConnection(widget.integrationId));
      setWidgetResult({ id: widget.id, data: response.data });
    } catch (error) {
      const failure = error instanceof Error ? error.message : t('widgets.queryFailed');
      setMessage(failure);
      toast.error(failure);
    } finally {
      setBusy(false);
    }
  }

  return {
    widgetForm,
    setWidgetForm,
    cards,
    widgetResult,
    removingWidget,
    setRemovingWidget,
    newWidget,
    editWidget,
    saveWidget,
    removeWidget,
    queryWidget,
  };
}

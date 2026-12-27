import { toast } from 'sonner';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  emptyForm,
  extraFields,
  connectionCall,
  type Connection,
  type ConnectionFormState,
  type IntegrationWidget,
  type Kind,
} from '@/features/integrations/connections/index';
import { integrations } from '@homora/contracts';
import { t } from '@/i18n/index';
import { api } from '@/lib/api-client';
import { readConnection } from '@/lib/connection-reading';
import { useIntegrationWidgets } from './use-integration-widgets';

const snapshot = (form: ConnectionFormState | null) => (form ? JSON.stringify(form) : '');

export function useConnectionsPage(
  initialDraft?: ConnectionFormState | null,
  onConnected?: () => void | Promise<void>,
) {
  const [items, setItems] = useState<Connection[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [widgets, setWidgets] = useState<IntegrationWidget[]>([]);
  const [form, setForm] = useState<ConnectionFormState | null>(initialDraft ?? null);
  const [formBase, setFormBase] = useState(snapshot(initialDraft ?? null));
  const [editing, setEditing] = useState<number | null>(null);
  const [focusSecret, setFocusSecret] = useState(false);
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState<'connections' | 'widgets'>('connections');
  const [picking, setPicking] = useState(false);
  /** Connection whose details are open in the dialog. */
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [resourcesOf, setResourcesOf] = useState<Connection | null>(null);
  const [result, setResult] = useState<{ id: number; data: unknown; checkedAt?: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [saveTesting, setSaveTesting] = useState(false);
  const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    const [data, widgetData] = await Promise.all([
      connectionCall(api.request(integrations.connections)),
      connectionCall(api.request(integrations.widgets)),
    ]);
    setItems(data);
    setWidgets(widgetData);
  }, []);
  const widgetActions = useIntegrationWidgets({ items, setWidgets, setBusy, setMessage, load });
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      api.request(integrations.connections, { signal: controller.signal }),
      api.request(integrations.widgets, { signal: controller.signal }),
    ])
      .then(([data, widgetData]) => {
        if (!controller.signal.aborted) {
          setItems(data);
          setWidgets(widgetData);
        }
        return null;
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoadFailed(true);
          setMessage(t('connections.loadFailed'));
        }
      });
    return () => controller.abort();
  }, []);

  const openForm = (next: ConnectionFormState) => {
    setForm(next);
    setFormBase(snapshot(next));
    setDiscarding(false);
  };
  /** Opens the add flow at the type picker. */
  function startAdding() {
    setEditing(null);
    setMessage('');
    setSelectedId(null);
    setPicking(true);
  }
  function startForm(next: ConnectionFormState) {
    setPicking(false);
    openForm(next);
  }
  function edit(item: Connection, fromFailure = false) {
    setEditing(item.id);
    setFocusSecret(fromFailure);
    openForm({
      ...emptyForm,
      type: item.type,
      name: item.name,
      url: item.url,
      allowPrivate: item.allowPrivate,
      values: Object.fromEntries(
        extraFields(item.type)
          .filter(({ kind }) => kind === 'text')
          .map(({ key }) => [key, typeof item[key] === 'string' ? item[key] : '']),
      ),
      flags: Object.fromEntries(
        extraFields(item.type)
          .filter(({ kind }) => kind === 'boolean')
          .map(({ key }) => [key, item[key] === true]),
      ),
    });
    setMessage('');
  }
  const dirty = form !== null && snapshot(form) !== formBase;
  function leaveForm() {
    setForm(null);
    setEditing(null);
    setDiscarding(false);
    setFocusSecret(false);
    setMessage('');
  }
  /** Cancel or close from the form: asks first when something was typed. */
  function cancelForm() {
    if (dirty) setDiscarding(true);
    else leaveForm();
  }
  /** Back to the details when editing, or closes when adding. */
  function closeDialog() {
    if (form) return cancelForm();
    setPicking(false);
    setSelectedId(null);
    setConfirmingRemoval(false);
  }
  function select(item: Connection | null) {
    setSelectedId(item?.id ?? null);
    setConfirmingRemoval(false);
    setMessage('');
  }

  async function save(event?: FormEvent, testAfterSave = false) {
    event?.preventDefault();
    if (!form) return;
    setBusy(true);
    setSaveTesting(testAfterSave);
    setMessage('');
    const optional = new Set(
      extraFields(form.type)
        .filter(({ required }) => !required)
        .map(({ key }) => key),
    );
    try {
      const payload = {
        type: form.type,
        name: form.name,
        url: form.url,
        allowPrivate: form.allowPrivate,
        ...(form.secret ? { secret: form.secret } : {}),
        ...(form.ca ? { ca: form.ca } : {}),
        ...(form.removeCa ? { removeCa: true } : {}),
        // Only the fields this integration declares; empty optional values are not sent.
        ...Object.fromEntries(
          extraFields(form.type)
            .filter(({ kind }) => kind !== 'boolean')
            .map(({ key }) => [key, form.values[key] ?? ''] as const)
            // Saved optional fields are sent even when empty, so they can be cleared.
            .filter(([key, value]) => value !== '' || (editing !== null && optional.has(key))),
        ),
        // Booleans are always sent, including false, so a stored flag can be turned off.
        ...Object.fromEntries(
          extraFields(form.type)
            .filter(({ kind }) => kind === 'boolean')
            .map(({ key }) => [key, form.flags[key] === true]),
        ),
      };
      const saved = await connectionCall(
        editing === null
          ? api.request(integrations.createConnection, { body: payload })
          : api.request(integrations.updateConnection, { params: { id: editing }, body: payload }),
      );
      let testFailed = false;
      if (testAfterSave) {
        try {
          await connectionCall(
            api.request(integrations.testConnection, { params: { id: saved.id } }),
          );
          toast.success(t('connections.testOk', { name: saved.name }));
        } catch (error) {
          testFailed = true;
          toast.error(error instanceof Error ? error.message : t('connections.operationFailed'));
        }
      }
      leaveForm();
      setResult(null);
      await load();
      // The details show the saved connection and, when asked, how the test went.
      setSelectedId(saved.id);
      if (!testAfterSave) toast.success(t('connections.saved'));
      else if (testFailed) toast.message(t('connections.saved'));
      if (editing === null && !testFailed) await onConnected?.();
    } catch (error) {
      const failure = error instanceof Error ? error.message : t('connections.saveFailed');
      setMessage(failure);
      toast.error(failure);
    } finally {
      setBusy(false);
      setSaveTesting(false);
    }
  }

  async function action(item: Connection, operation: 'test' | 'data' | 'delete') {
    setBusy(true);
    setTesting(operation === 'test');
    setMessage('');
    if (operation !== 'data') setResult(null);
    try {
      if (operation === 'delete') {
        await connectionCall(
          api.request(integrations.removeConnection, { params: { id: item.id } }),
        );
        setSelectedId(null);
        setConfirmingRemoval(false);
        await load();
        toast.success(t('connections.removed'));
      } else if (operation === 'test') {
        try {
          await connectionCall(
            api.request(integrations.testConnection, { params: { id: item.id } }),
          );
          toast.success(t('connections.testOk', { name: item.name }));
        } catch (error) {
          toast.error(error instanceof Error ? error.message : t('connections.operationFailed'));
        }
        // The result of the test, success or failure, is stored; the list shows it.
        await load();
      } else {
        const response = await connectionCall(readConnection(item.id, undefined, 'data', true));
        setResult({ id: item.id, data: response.data, checkedAt: response.checkedAt });
      }
    } catch (error) {
      const failure = error instanceof Error ? error.message : t('connections.operationFailed');
      setMessage(failure);
      toast.error(failure);
    } finally {
      setBusy(false);
      setTesting(false);
    }
  }
  const editingItem = editing === null ? undefined : items?.find((item) => item.id === editing);
  const selected = selectedId === null ? null : (items?.find((i) => i.id === selectedId) ?? null);
  const counts = (items ?? []).reduce<Partial<Record<Kind, number>>>((acc, item) => {
    acc[item.type] = (acc[item.type] ?? 0) + 1;
    return acc;
  }, {});
  return {
    ...widgetActions,
    items,
    loadFailed,
    setLoadFailed,
    widgets,
    form,
    setForm,
    editing,
    editingItem,
    focusSecret,
    message,
    setMessage,
    tab,
    setTab,
    picking,
    setPicking,
    selected,
    select,
    confirmingRemoval,
    setConfirmingRemoval,
    discarding,
    setDiscarding,
    resourcesOf,
    setResourcesOf,
    result,
    busy,
    testing,
    saveTesting,
    counts,
    load,
    startAdding,
    startForm,
    edit,
    leaveForm,
    cancelForm,
    closeDialog,
    save,
    action,
  };
}

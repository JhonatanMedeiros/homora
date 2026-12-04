import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  DEFAULT_MONITOR_SETTINGS,
  type HostLink,
  type MonitorSettings,
  type Service,
  type ServiceInput,
} from '@homora/shared';
import { useHostInventory } from '@/features/topology/use-host-inventory';
import { useDependencies } from '@/features/topology/use-dependencies';
import { useLinkTypes } from './use-link-types';
import type { useServices } from './use-services';
import { clearDraft, readDraft, writeDraft } from './service-draft';
import type { Section } from './service-form-summary';
import { monitoring, publicStatus, services as serviceRoutes } from '@homora/contracts';
import { t } from '@/i18n';
import { ApiError, api, apiErrorText } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { emptyService } from '@/lib/services';
import { linkDrafts, linkInputs, sameLinks, type LinkDraft } from '@/lib/service-links';

type ServicesData = ReturnType<typeof useServices>;
type Dependencies = ReturnType<typeof useDependencies>;

function serviceDraft(service: Service | undefined, allowPrivateDefault: boolean): ServiceInput {
  return service
    ? {
        name: service.name,
        url: service.url,
        alias: service.alias ?? null,
        category: service.category,
        description: service.description,
        icon: service.icon ?? '',
        position: service.position ?? 0,
        allowPrivate: service.allowPrivate === true,
        checkInsecure: service.checkInsecure === true,
        openTarget: service.openTarget ?? 'new-tab',
        checkType: service.checkType ?? 'http',
        checkInterval: service.checkInterval ?? null,
        expectedStatus: service.expectedStatus ?? null,
        checkPath: service.checkPath ?? null,
        checkUrl: service.checkUrl ?? null,
        checkMatch: service.checkMatch ?? null,
      }
    : { ...emptyService, allowPrivate: allowPrivateDefault };
}

type Options = {
  formRoute: 'new' | number | null;
  hostView: boolean;
  data: ServicesData;
  deps: Dependencies;
  navigate: (path: string, replace?: boolean) => void;
  announce: (text: string) => void;
  onOpenForm: () => void;
  onSaved: () => void;
  /** Alert settings and tags of every service, as the server reports them. */
  monitorSettings?: Record<number, MonitorSettings>;
  tagMap?: Record<number, string[]>;
  /** Called after the alert settings or the tags of a service were saved, so the page reloads them. */
  onMonitoringSaved?: () => void;
  onTagsSaved?: () => void;
  /** The section the form route opens on; the first one when absent. */
  initialSection?: Section;
};

/** A form a private-address default arrives for, while it is still untouched. */
const seed = (current: ServiceInput) =>
  current.name || current.url || current.allowPrivate
    ? current
    : { ...current, allowPrivate: true };

/** A follow-up write that failed is reported with its own message. */
const orFail = (message: string) => () => {
  throw new Error(message);
};

export function useServiceEditor({
  formRoute,
  hostView,
  data,
  deps,
  navigate,
  announce,
  onOpenForm,
  onSaved,
  monitorSettings,
  tagMap = {},
  onMonitoringSaved,
  onTagsSaved,
  initialSection,
}: Options) {
  const { services, refresh } = data;
  const [form, setForm] = useState<ServiceInput>(emptyService);
  const [shared, setShared] = useState(false);
  // Alert settings and tags live apart from the card. `null` means untouched, so the form shows
  // what the server reports (even when that arrives after the form opened) until a field changes.
  const [monitorDraft, setMonitorDraft] = useState<MonitorSettings | null>(null);
  const [tagDraft, setTagDraft] = useState<string[] | null>(null);
  // Extra addresses are saved with the card. The request carries them only when they differ from
  // what the form opened with, so an untouched list leaves the server's copy alone.
  const [linkDraft, setLinkDraft] = useState<LinkDraft[]>([]);
  const linkBase = useRef<LinkDraft[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [host, setHost] = useState<HostLink | null>(null);
  // Dependency edits are applied with the card when the form is saved.
  const [depAdded, setDepAdded] = useState<number[]>([]);
  const [depRemoved, setDepRemoved] = useState<number[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const privateDefaultRef = useRef(false);
  /** The card as the form opened, to tell whether closing it would lose typing. */
  const [opened, setOpened] = useState<ServiceInput>(emptyService);
  const [section, setSection] = useState<Section>('look');
  const initializedRoute = useRef<'new' | number | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const linkedConnections = useMemo(
    () => [
      ...new Set(services.flatMap((service) => (service.host ? [service.host.connectionId] : []))),
    ],
    [services],
  );
  const hostData = useHostInventory(hostView || formOpen, linkedConnections);
  const linkTypes = useLinkTypes(formOpen, () => void refresh());

  const privateDefault = useApiQuery(serviceRoutes.defaults).data?.allowPrivate === true;
  useEffect(() => {
    privateDefaultRef.current = privateDefault;
    // It can arrive after a "new service" form opened: seed it while the form is untouched.
    if (privateDefault && initializedRoute.current === 'new') {
      setForm(seed);
      setOpened(seed);
    }
  }, [privateDefault]);

  function openForm(service?: Service, at: Section = 'look') {
    onOpenForm();
    setSection(at);
    navigate(service ? `/manage/services/${service.id}/edit` : '/manage/services/new');
    setEditing(service?.id ?? null);
    setHost(service?.host ?? null);
    setDepAdded([]);
    setDepRemoved([]);
    setShared(service?.isPublic === true);
    setMonitorDraft(null);
    setTagDraft(null);
    linkBase.current = linkDrafts(service?.links);
    setLinkDraft(linkBase.current);
    startDraft(service?.id ?? null, serviceDraft(service, privateDefaultRef.current));
    setFormError('');
    setFormOpen(true);
  }

  /** Starts from what this tab had typed for the same card, such as before the session expired. */
  function startDraft(id: number | null, base: ServiceInput) {
    setOpened(base);
    setForm(readDraft(id) ?? base);
  }

  const dirty =
    formOpen &&
    (JSON.stringify(form) !== JSON.stringify(opened) ||
      !sameLinks(linkDraft, linkBase.current) ||
      monitorDraft !== null ||
      tagDraft !== null ||
      depAdded.length > 0 ||
      depRemoved.length > 0);
  useEffect(() => {
    if (formOpen && JSON.stringify(form) !== JSON.stringify(opened)) writeDraft(editing, form);
  }, [formOpen, editing, form, opened]);

  function closeForm() {
    clearDraft();
    try {
      sessionStorage.setItem('homora-focus-service', editing === null ? 'new' : String(editing));
    } catch {
      /* storage unavailable */
    }
    setFormOpen(false);
    navigate('/services', true);
  }

  useEffect(() => {
    if (formRoute === null) {
      initializedRoute.current = null;
      // Synchronize the controlled dialog with browser history.
      setFormOpen(false);
      return;
    }
    const service =
      typeof formRoute === 'number' ? services.find((item) => item.id === formRoute) : undefined;
    if (initializedRoute.current === formRoute) return;
    if (typeof formRoute === 'number' && !service) {
      setFormOpen(false);
      return;
    }
    initializedRoute.current = formRoute;
    // Initialize the draft once per route after service data arrives.
    setSection(initialSection ?? 'look');
    setEditing(service?.id ?? null);
    setHost(service?.host ?? null);
    setDepAdded([]);
    setDepRemoved([]);
    setShared(service?.isPublic === true);
    setMonitorDraft(null);
    setTagDraft(null);
    linkBase.current = linkDrafts(service?.links);
    setLinkDraft(linkBase.current);
    startDraft(service?.id ?? null, serviceDraft(service, privateDefaultRef.current));
    setFormError('');
    setFormOpen(true);
  }, [formRoute, services, initialSection]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const body = {
        ...form,
        host,
        ...(sameLinks(linkDraft, linkBase.current) ? {} : { links: linkInputs(linkDraft) }),
      };
      const saved =
        editing === null
          ? await api.request(serviceRoutes.create, { body })
          : await api.request(serviceRoutes.update, { params: { id: editing }, body });
      const savedId = saved.id;
      const wasShared =
        editing !== null && services.find((service) => service.id === editing)?.isPublic === true;
      if (shared !== wasShared) {
        await api
          .request(publicStatus.setServicePublic, {
            params: { id: savedId },
            body: { isPublic: shared },
          })
          .catch(orFail(t('error.savePublic')));
      }
      {
        const before = (editing !== null && monitorSettings?.[editing]) || DEFAULT_MONITOR_SETTINGS;
        if (monitorDraft && JSON.stringify(before) !== JSON.stringify(monitorDraft)) {
          await api
            .request(monitoring.setSettings, { params: { id: savedId }, body: monitorDraft })
            .catch(orFail(t('error.saveMonitoring')));
          onMonitoringSaved?.();
        }
        if (tagDraft && JSON.stringify(tagDraft) !== JSON.stringify(tagMap[savedId] ?? [])) {
          await api
            .request(serviceRoutes.setTags, { params: { id: savedId }, body: { tags: tagDraft } })
            .catch(orFail(t('error.saveTags')));
          onTagsSaved?.();
        }
        for (const id of depAdded) {
          const failure = await deps.add(savedId, id);
          if (failure) throw new Error(failure);
        }
        for (const id of depRemoved) {
          const failure = await deps.remove(savedId, id);
          if (failure) throw new Error(failure);
        }
      }
      const wasNew = editing === null;
      closeForm();
      onSaved();
      await refresh();
      announce(wasNew ? t('page.added') : t('page.saved'));
    } catch (error) {
      const message =
        error instanceof ApiError
          ? apiErrorText(error, t('error.save'))
          : error instanceof Error && error.message
            ? error.message
            : t('error.save');
      setFormError(message);
    } finally {
      setSaving(false);
    }
  }

  return {
    form,
    setForm,
    shared,
    setShared,
    monitoring: {
      value:
        monitorDraft ??
        (editing === null ? undefined : monitorSettings?.[editing]) ??
        DEFAULT_MONITOR_SETTINGS,
      onChange: setMonitorDraft,
    },
    tags: {
      value: tagDraft ?? (editing === null ? [] : (tagMap[editing] ?? [])),
      onChange: setTagDraft,
    },
    links: {
      value: linkDraft,
      onChange: setLinkDraft,
      types: linkTypes,
    },
    formOpen,
    dirty,
    section,
    host,
    setHost,
    depAdded,
    depRemoved,
    setDepAdded,
    setDepRemoved,
    editing,
    formError,
    saving,
    nameInput,
    openForm,
    closeForm,
    save,
    hostData,
  };
}

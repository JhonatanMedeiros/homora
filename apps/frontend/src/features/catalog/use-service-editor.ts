import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_MONITOR_SETTINGS,
  type HostLink,
  type MonitorSettings,
  type Service,
  type ServiceInput,
} from '@homora/shared';
import { useHostInventory } from '@/features/topology/use-host-inventory';
import type { useDependencies } from '@/features/topology/use-dependencies';
import { useLinkTypes } from './use-link-types';
import type { useServices } from './use-services';
import { clearDraft, readDraft, seed, serviceDraft, writeDraft } from './service-draft';
import type { Section } from './service-form-summary';
import { services as serviceRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { emptyService } from '@/lib/services';
import { linkDrafts, sameLinks, type LinkDraft } from '@/lib/service-links';
import { useServiceSave } from './use-service-save';

type ServicesData = ReturnType<typeof useServices>;
type Dependencies = ReturnType<typeof useDependencies>;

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
  /** Addresses the form opened with, so an untouched list is left out of the save request. */
  const [linkBase, setLinkBase] = useState<LinkDraft[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [host, setHost] = useState<HostLink | null>(null);
  // Dependency edits are applied with the card when the form is saved.
  const [depAdded, setDepAdded] = useState<number[]>([]);
  const [depRemoved, setDepRemoved] = useState<number[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  /** The card as the form opened, to tell whether closing it would lose typing. */
  const [opened, setOpened] = useState<ServiceInput>(emptyService);
  const [section, setSection] = useState<Section>('look');
  /** The route whose draft is already on screen. A missing card stays unset so it can retry. */
  const [appliedRoute, setAppliedRoute] = useState<'new' | number | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const linkedConnections = useMemo(
    () => [
      ...new Set(services.flatMap((service) => (service.host ? [service.host.connectionId] : []))),
    ],
    [services],
  );
  const hostData = useHostInventory(hostView || formOpen, linkedConnections);
  const linkTypes = useLinkTypes(formOpen, () => void refresh());

  // Whether a new service may use a private address. The server answers after the page opens.
  const allowPrivateDefault = useApiQuery(serviceRoutes.defaults).data?.allowPrivate === true;

  const { save, saving, formError, setFormError } = useServiceSave({
    form,
    host,
    linkDraft,
    linkBase,
    editing,
    shared,
    services,
    monitorDraft,
    monitorSettings,
    tagDraft,
    tagMap,
    depAdded,
    depRemoved,
    deps,
    refresh,
    announce,
    closeForm,
    onSaved,
    onMonitoringSaved,
    onTagsSaved,
  });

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
    const links = linkDrafts(service?.links);
    setLinkBase(links);
    setLinkDraft(links);
    startDraft(service?.id ?? null, serviceDraft(service, allowPrivateDefault));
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
      !sameLinks(linkDraft, linkBase) ||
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

  // The dialog follows the route. Applying it while rendering opens the form before paint, and a
  // remembered route keeps a later services refresh from replacing what is being typed.
  if (formRoute === null) {
    if (appliedRoute !== null || formOpen) {
      setAppliedRoute(null);
      if (formOpen) setFormOpen(false);
    }
  } else if (appliedRoute !== formRoute) {
    const service =
      typeof formRoute === 'number' ? services.find((item) => item.id === formRoute) : undefined;
    if (typeof formRoute === 'number' && !service) {
      // The card is not in the list yet. Stay closed and try again when it arrives.
      if (formOpen) setFormOpen(false);
    } else {
      const links = linkDrafts(service?.links);
      setAppliedRoute(formRoute);
      setSection(initialSection ?? 'look');
      setEditing(service?.id ?? null);
      setHost(service?.host ?? null);
      setDepAdded([]);
      setDepRemoved([]);
      setShared(service?.isPublic === true);
      setMonitorDraft(null);
      setTagDraft(null);
      setLinkBase(links);
      setLinkDraft(links);
      startDraft(service?.id ?? null, serviceDraft(service, allowPrivateDefault));
      setFormError('');
      setFormOpen(true);
    }
  } else if (allowPrivateDefault && appliedRoute === 'new' && seed(form) !== form) {
    // The default arrived after the new-service form opened, and nothing has been typed yet.
    setForm(seed);
    setOpened(seed);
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

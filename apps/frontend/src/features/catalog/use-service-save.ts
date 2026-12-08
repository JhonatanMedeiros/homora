import { useState, type FormEvent } from 'react';
import {
  DEFAULT_MONITOR_SETTINGS,
  type HostLink,
  type MonitorSettings,
  type Service,
  type ServiceInput,
} from '@homora/shared';
import { monitoring, publicStatus, services as serviceRoutes } from '@homora/contracts';
import { t } from '@/i18n';
import { ApiError, api, apiErrorText } from '@/lib/api-client';
import { linkInputs, sameLinks, type LinkDraft } from '@/lib/service-links';
import type { useDependencies } from '@/features/topology/use-dependencies';

type Dependencies = ReturnType<typeof useDependencies>;

/** A follow-up write that failed is reported with its own message. */
const orFail = (message: string) => () => {
  throw new Error(message);
};

/** Saving the card and, after it, everything that is stored apart from it. */
export function useServiceSave({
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
}: {
  form: ServiceInput;
  host: HostLink | null;
  linkDraft: LinkDraft[];
  linkBase: LinkDraft[];
  editing: number | null;
  shared: boolean;
  services: Service[];
  monitorDraft: MonitorSettings | null;
  monitorSettings?: Record<number, MonitorSettings>;
  tagDraft: string[] | null;
  tagMap: Record<number, string[]>;
  depAdded: number[];
  depRemoved: number[];
  deps: Dependencies;
  refresh: () => Promise<unknown> | unknown;
  announce: (text: string) => void;
  closeForm: () => void;
  onSaved: () => void;
  onMonitoringSaved?: () => void;
  onTagsSaved?: () => void;
}) {
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const body = {
        ...form,
        host,
        ...(sameLinks(linkDraft, linkBase) ? {} : { links: linkInputs(linkDraft) }),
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
          // oxlint-disable-next-line eslint/no-await-in-loop -- writes in order, so a failure stops the rest
          const failure = await deps.add(savedId, id);
          if (failure) throw new Error(failure);
        }
        for (const id of depRemoved) {
          // oxlint-disable-next-line eslint/no-await-in-loop -- writes in order, so a failure stops the rest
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

  return { save, saving, formError, setFormError };
}

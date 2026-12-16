import { toast } from 'sonner';
import { useCallback, useState, type FormEvent } from 'react';
import type { useServices } from '@/features/catalog/use-services';
import { groups } from '@homora/contracts';
import { t } from '@/i18n/index';
import { api, apiErrorText } from '@/lib/api-client';

type ServicesData = ReturnType<typeof useServices>;

type Options = {
  data: ServicesData;
  activePageId: number;
  announce: (text: string) => void;
  onSaved: () => void;
};

export function useServiceGroups({ data, activePageId, announce, onSaved }: Options) {
  const { groupRows, pages, refresh } = data;
  const [editingGroup, setEditingGroup] = useState<number | null>(null);
  const [groupDraft, setGroupDraft] = useState('');
  const [groupError, setGroupError] = useState('');
  const [removingGroup, setRemovingGroup] = useState<{ id: number; name: string } | null>(null);

  const beginRename = useCallback((id: number, name: string) => {
    setEditingGroup(id);
    setGroupDraft(name);
  }, []);

  const cancelRename = useCallback(() => {
    if (editingGroup === null) return;
    const id = editingGroup;
    setEditingGroup(null);
    setGroupDraft('');
    document.querySelector<HTMLButtonElement>(`[data-group-edit="${id}"]`)?.focus();
  }, [editingGroup]);

  async function saveGroup(event: FormEvent) {
    event.preventDefault();
    setGroupError('');
    try {
      if (editingGroup === null)
        await api.request(groups.create, {
          body: { name: groupDraft, ...(pages.length > 1 && { pageId: activePageId }) },
        });
      else
        await api.request(groups.rename, {
          params: { id: editingGroup },
          body: { name: groupDraft },
        });
      const wasEditing = editingGroup !== null;
      setEditingGroup(null);
      setGroupDraft('');
      onSaved();
      await refresh();
      announce(
        t(wasEditing ? 'group.saved' : 'group.added', {
          name: groupDraft.trim(),
        }),
      );
      if (wasEditing) document.querySelector<HTMLButtonElement>('[data-group-add]')?.focus();
    } catch (error) {
      const message = apiErrorText(error, t('error.saveGroup'));
      setGroupError(message);
      toast.error(message);
    }
  }

  async function deleteGroup(id: number) {
    try {
      const name = groupRows.find((group) => group.id === id)?.name;
      await api.request(groups.remove, { params: { id } });
      await refresh();
      if (name) announce(t('group.removed', { name }));
      document.querySelector<HTMLButtonElement>('[data-group-add]')?.focus();
    } catch (error) {
      const message = apiErrorText(error, t('error.removeGroup'));
      setGroupError(message);
      toast.error(message);
    }
  }

  return {
    editingGroup,
    beginRename,
    cancelRename,
    groupDraft,
    setGroupDraft,
    groupError,
    setGroupError,
    removingGroup,
    setRemovingGroup,
    saveGroup,
    deleteGroup,
  };
}

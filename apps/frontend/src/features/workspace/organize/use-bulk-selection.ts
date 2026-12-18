import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { maintenance, services as serviceRoutes } from '@homora/contracts';
import type { Service } from '@homora/shared';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { t } from '@/i18n/index';

type Deps = {
  services: Service[];
  tagMap: Record<number, string[]>;
  moveToGroup: (service: Service, group: string) => Promise<void> | void;
  reloadTags: () => void;
  reloadMaintenance: () => void;
};

/** Selection and batch operations for Organize mode on the Services screen. */
export function useBulkSelection({
  services,
  tagMap,
  moveToGroup,
  reloadTags,
  reloadMaintenance,
}: Deps) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [busy, setBusy] = useState(false);

  const selected = services.filter((item) => selectedIds.has(item.id));

  const toggle = useCallback((id: number) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelectedIds(new Set(services.map((item) => item.id)));
  }, [services]);

  const clear = useCallback(() => setSelectedIds(new Set()), []);

  async function bulkMove(group: string) {
    const targets = selected.filter((item) => item.category !== group);
    if (targets.length === 0) {
      clear();
      return;
    }
    setBusy(true);
    const results = await Promise.allSettled(
      targets.map(async (item) => {
        await moveToGroup(item, group);
      }),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;
    setBusy(false);
    clear();
    if (failed > 0) toast.error(t('bulk.error'));
    else toast.success(t('bulk.moved', { count: targets.length, group }));
  }

  async function bulkAddTag(tag: string) {
    const targets = selected.filter((item) => !(tagMap[item.id] ?? []).includes(tag));
    if (selected.length === 0) return;
    setBusy(true);
    const results = await Promise.allSettled(
      targets.map((item) =>
        api.request(serviceRoutes.setTags, {
          params: { id: item.id },
          body: { tags: [...(tagMap[item.id] ?? []), tag] },
        }),
      ),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;
    reloadTags();
    setBusy(false);
    clear();
    if (failed > 0) toast.error(t('bulk.error'));
    else toast.success(t('bulk.tagged', { tag, count: selected.length }));
  }

  async function bulkMaintenance1h() {
    if (selected.length === 0) return;
    setBusy(true);
    const startsAt = Date.now();
    const endsAt = startsAt + 60 * 60_000;
    const results = await Promise.allSettled(
      selected.map((item) =>
        api.request(maintenance.create, {
          params: { id: item.id },
          body: { startsAt, endsAt, note: t('bulk.maintenanceNote') },
        }),
      ),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;
    void invalidate(maintenance.list);
    reloadMaintenance();
    setBusy(false);
    clear();
    if (failed > 0) toast.error(t('bulk.error'));
    else toast.success(t('bulk.maintained', { count: selected.length }));
  }

  return {
    selectedIds,
    selected,
    busy,
    toggle,
    selectAll,
    clear,
    bulkMove,
    bulkAddTag,
    bulkMaintenance1h,
  };
}

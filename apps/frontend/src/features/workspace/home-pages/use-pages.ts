import { useCallback, useEffect, useState } from 'react';
import { pages as pageRoutes, type PageView } from '@homora/contracts';
import { t } from '@/i18n';
import { api, apiErrorText } from '@/lib/api-client';
import { setApiData } from '@/lib/server-state';

export type PageRow = PageView;

/** Every change answers the whole list; null means it was saved, text says why not. */
async function mutatePages(
  write: Promise<PageRow[]>,
  onPages?: (next: PageRow[]) => void,
): Promise<string | null> {
  try {
    const next = await write;
    setApiData(pageRoutes.list, undefined, () => next);
    onPages?.(next);
    return null;
  } catch (error) {
    return apiErrorText(error, t('pages.saveFailed'));
  }
}

export const addPage = (name: string, onPages?: (next: PageRow[]) => void) =>
  mutatePages(api.request(pageRoutes.create, { body: { name } }), onPages);

export const renamePage = (id: number, name: string, onPages?: (next: PageRow[]) => void) =>
  mutatePages(
    api.request(pageRoutes.rename, { params: { id: String(id) }, body: { name } }),
    onPages,
  );

export const removePage = (id: number, moveTo?: number, onPages?: (next: PageRow[]) => void) =>
  mutatePages(
    api.request(pageRoutes.remove, {
      params: { id: String(id) },
      query: moveTo === undefined ? {} : { moveTo },
    }),
    onPages,
  );

export const reorderPages = (ids: number[], onPages?: (next: PageRow[]) => void) =>
  mutatePages(api.request(pageRoutes.order, { body: { ids } }), onPages);

/** The pages (tabs of the Home) and the changes the manager can make to them. */
export function usePages(enabled = true) {
  const [pages, setPages] = useState<PageRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setPages(await api.request(pageRoutes.list));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    // State is set only after the response. Awaiting the reload keeps that update out of this effect.
    void (async () => {
      await reload();
    })();
  }, [enabled, reload]);

  const add = (name: string, onCreated?: (id: number) => void) => {
    const previousIds = new Set(pages.map((page) => page.id));
    return addPage(name, (next) => {
      setPages(next);
      const created = next.find((page) => !previousIds.has(page.id));
      if (created) onCreated?.(created.id);
    });
  };
  const rename = (id: number, name: string) => renamePage(id, name, setPages);
  const remove = (id: number, moveTo?: number) => removePage(id, moveTo, setPages);
  const reorder = (ids: number[]) => reorderPages(ids, setPages);

  return { pages, loaded, loadFailed, reload, add, rename, remove, reorder };
}

/** Stable across page renames and moves. The five colors are defined in style.css. */
export function pageTone(id: number) {
  return (id - 1) % 5;
}

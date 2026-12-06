import { useCallback, useEffect, useState } from 'react';
import type { StoredSummaryLayout, SummaryChange } from '@homora/shared';
import { summaryLayouts } from '@homora/contracts';
import { t } from '@/i18n';
import { api, ApiError, apiErrorText } from '@/lib/api-client';

export type SummarySave = { ok: true } | { ok: false; message: string };

/** The saved arrangement of every page, and the way to save an edit of one. */
export function useSummaryLayouts() {
  const [layouts, setLayouts] = useState<StoredSummaryLayout[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const body = await api.request(summaryLayouts.list);
      setLayouts(body);
      setFailed(false);
      return body;
    } catch {
      setFailed(true);
      return null;
    }
  }, []);

  useEffect(() => {
    // State is set only after the response. Awaiting the reload keeps that update out of this effect.
    void (async () => {
      await reload();
    })();
  }, [reload]);

  const save = useCallback(async (pageId: number, change: SummaryChange): Promise<SummarySave> => {
    try {
      const saved = await api.request(summaryLayouts.save, {
        params: { id: String(pageId) },
        body: change,
      });
      setLayouts((rows) => [...(rows ?? []).filter((row) => row.pageId !== pageId), saved]);
      return { ok: true };
    } catch (error) {
      // A newer arrangement is on the server: say what each choice does now.
      if (error instanceof ApiError && error.code === 'summary-layout-conflict')
        return { ok: false, message: t('summarygrid.conflict') };
      return { ok: false, message: apiErrorText(error, t('summarygrid.saveFailed')) };
    }
  }, []);

  return { layouts, failed, reload, save };
}

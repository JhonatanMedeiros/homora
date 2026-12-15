import { useEffect, useState } from 'react';
import { configTransfer, pages as pageRoutes } from '@homora/contracts';
import { api } from '@/lib/api-client';
import type { Source } from './transfer-model';

export type ConfigPageOption = { id: number; name: string };

function preview(content: string, source: Source) {
  return api.request(configTransfer.preview, { body: { content, source } });
}

function apply(input: {
  content: string;
  source: Source;
  keepPrivate: boolean;
  pageId?: number;
  expectedVersion: number;
  copyRunbooks?: boolean;
  copyInventory?: string[];
}) {
  return api.request(configTransfer.apply, { body: input });
}

export function useConfigTransferApi() {
  const [pages, setPages] = useState<ConfigPageOption[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    api
      .request(pageRoutes.list, { signal: controller.signal })
      .then((data) => setPages(data.map(({ id, name }) => ({ id, name }))))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return { pages, preview, apply };
}

import { useState } from 'react';
import {
  inventoryCategories,
  inventoryImportRoutes,
  type ImportRow,
  type InventoryImportPreview,
} from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { buildRows, type ImportMapping, type ImportTable } from './import-file';
import { categoryName } from '../labels';
import { useInventoryAction } from '../use-inventory';

/** Asks what the mapped rows would do. */
export function useImportPreview(table: ImportTable) {
  const categories = useApiQuery(inventoryCategories.list).data?.categories ?? [];
  const [seen, setSeen] = useState<{ rows: ImportRow[]; preview: InventoryImportPreview } | null>(
    null,
  );
  const check = useInventoryAction(
    async (rows: ImportRow[]) => ({
      rows,
      preview: await api.request(inventoryImportRoutes.preview, { body: { rows } }),
    }),
    { onSuccess: setSeen },
  );
  return {
    seen,
    error: check.error,
    pending: check.isPending,
    forget: () => setSeen(null),
    ask: (mapping: ImportMapping) => {
      const names = categories.map((item) => ({ uid: item.uid, name: categoryName(item) }));
      check.mutate(buildRows(table, mapping, names));
    },
  };
}

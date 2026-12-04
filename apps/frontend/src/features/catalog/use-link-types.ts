import { useCallback } from 'react';
import type { LinkColor } from '@homora/shared';
import { linkTypes } from '@homora/contracts';
import type { LinkTypeWithUses } from '@/lib/service-links';
import { t } from '@/i18n';
import { api, apiErrorText } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';

export type LinkTypesApi = {
  types: LinkTypeWithUses[];
  /** Each write resolves to the saved type, or to an error message to show. */
  create: (
    name: string,
    color: LinkColor,
  ) => Promise<{ type: LinkTypeWithUses } | { error: string }>;
  update: (
    id: number,
    patch: { name?: string; color?: LinkColor },
  ) => Promise<{ type: LinkTypeWithUses } | { error: string }>;
  remove: (id: number) => Promise<{ ok: true } | { error: string }>;
};

const none: LinkTypeWithUses[] = [];

/** Runs a write and reloads the types; a failure resolves to the message to show. */
async function write<T>(run: () => Promise<T>): Promise<{ data: T } | { error: string }> {
  try {
    const data = await run();
    await invalidate(linkTypes.list);
    return { data };
  } catch (error) {
    return { error: apiErrorText(error, t('linkType.error')) };
  }
}

/**
 * Address types shared by every card (name and color). Loaded while the service form is open.
 * `onChanged` runs after a type was renamed, recolored or deleted, so cards that show it reload.
 */
export function useLinkTypes(enabled: boolean, onChanged?: () => void): LinkTypesApi {
  // Types are auxiliary: the form still works without them.
  const { data: types = none } = useApiQuery(linkTypes.list, undefined, { enabled });
  const changed = useCallback(() => onChanged?.(), [onChanged]);
  return {
    types,
    async create(name, color) {
      const result = await write(() => api.request(linkTypes.create, { body: { name, color } }));
      return 'error' in result ? result : { type: result.data };
    },
    async update(id, patch) {
      const result = await write(() =>
        api.request(linkTypes.update, { params: { id }, body: patch }),
      );
      if ('error' in result) return result;
      changed();
      return { type: { ...result.data, uses: 0 } };
    },
    async remove(id) {
      const result = await write(() => api.request(linkTypes.remove, { params: { id } }));
      if ('error' in result) return result;
      changed();
      return { ok: true };
    },
  };
}

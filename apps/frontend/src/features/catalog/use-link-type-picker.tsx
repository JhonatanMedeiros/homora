import { useState } from 'react';
import {
  LINK_COLORS,
  LINK_TYPES_MAX,
  sameLinkTypeName,
  SUGGESTED_LINK_TYPES,
  type LinkColor,
} from '@homora/shared';
import type { LinkTypesApi } from './use-link-types';
import { t } from '@/i18n';

import { SUGGESTION_KEY } from './link-type-labels';
export type Editing = {
  id: number;
  name: string;
  color: LinkColor;
  confirming: boolean;
  fresh: boolean;
};

export type Props = {
  /** The row's number, for the accessible name. */
  index: number;
  value: number | null;
  api: LinkTypesApi;
  onChange: (typeId: number | null) => void;
};

/**
 * Combobox for the type of an extra address: choose a type, or type a new name and create it on
 * the spot, then pick its color. The pencil next to each type renames, recolors or deletes it.
 * Types are shared by every card, so a change shows everywhere.
 */

/** The state and actions of LinkTypePicker. */
export function useLinkTypePicker({ index, value, api, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const current = api.types.find((type) => type.id === value) ?? null;
  const atLimit = api.types.length >= LINK_TYPES_MAX;

  const reset = () => {
    setQuery('');
    setEditing(null);
    setError('');
  };
  const nextColor = () =>
    LINK_COLORS.find((color) => !api.types.some((type) => type.color === color)) ??
    LINK_COLORS[api.types.length % LINK_COLORS.length];

  /** Creates the type (a typed name or a suggestion) and selects it; typed names open the color step. */
  const create = async (rawName: string, color: LinkColor, pickColor: boolean) => {
    setBusy(true);
    setError('');
    const result = await api.create(rawName, color);
    setBusy(false);
    if ('error' in result) return setError(result.error);
    onChange(result.type.id);
    if (pickColor)
      setEditing({
        id: result.type.id,
        name: result.type.name,
        color: result.type.color,
        confirming: false,
        fresh: true,
      });
    else {
      setOpen(false);
      reset();
    }
  };
  const save = async () => {
    if (!editing) return;
    setBusy(true);
    setError('');
    const result = await api.update(editing.id, { name: editing.name, color: editing.color });
    setBusy(false);
    if ('error' in result) return setError(result.error);
    setOpen(false);
    reset();
  };
  const remove = async () => {
    if (!editing) return;
    setBusy(true);
    const result = await api.remove(editing.id);
    setBusy(false);
    if ('error' in result) return setError(result.error);
    if (value === editing.id) onChange(null);
    reset();
  };

  const text = query.trim();
  const suggestions = SUGGESTED_LINK_TYPES.map((item) =>
    Object.assign({}, item, { name: t(SUGGESTION_KEY[item.key]) }),
  ).filter((item) => !api.types.some((type) => sameLinkTypeName(type.name, item.name)));
  const exists =
    api.types.some((type) => sameLinkTypeName(type.name, text)) ||
    suggestions.some((item) => sameLinkTypeName(item.name, text));
  const editingType = editing ? api.types.find((type) => type.id === editing.id) : null;

  return {
    index,
    value,
    api,
    onChange,
    open,
    setOpen,
    query,
    setQuery,
    editing,
    setEditing,
    error,
    setError,
    busy,
    current,
    atLimit,
    reset,
    nextColor,
    create,
    save,
    remove,
    text,
    suggestions,
    exists,
    editingType,
  };
}

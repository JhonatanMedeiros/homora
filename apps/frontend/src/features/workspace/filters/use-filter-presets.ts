import { useCallback, useState } from 'react';
import { STATUS_FILTERS, type StatusFilter } from './status-filter-model';

export type FilterPreset = {
  id: string;
  name: string;
  statusFilter: StatusFilter;
  category: string | null;
  tag: string | null;
  favoritesOnly: boolean;
};

const STORAGE_KEY = 'homora:service-filter-presets:v1';
const MAX_PRESETS = 8;

function parsePresets(raw: string | null): FilterPreset[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id : '',
        name: typeof item.name === 'string' ? item.name.trim() : '',
        statusFilter:
          typeof item.statusFilter === 'string' &&
          STATUS_FILTERS.includes(item.statusFilter as StatusFilter)
            ? (item.statusFilter as StatusFilter)
            : 'all',
        category: typeof item.category === 'string' ? item.category : null,
        tag: typeof item.tag === 'string' ? item.tag : null,
        favoritesOnly: item.favoritesOnly === true,
      }))
      .filter((item) => item.id !== '' && item.name !== '')
      .slice(0, MAX_PRESETS);
  } catch {
    return [];
  }
}

function readStored(): FilterPreset[] {
  try {
    return parsePresets(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function writeStored(presets: FilterPreset[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Storage full or unavailable.
  }
}

/** Local saved filter presets for the Services view. */
export function useFilterPresets() {
  const [presets, setPresets] = useState<FilterPreset[]>(() => readStored());

  const savePreset = useCallback((name: string, filters: Omit<FilterPreset, 'id' | 'name'>) => {
    const clean = name.trim();
    if (!clean) return;
    setPresets((current) => {
      const next: FilterPreset[] = [
        ...current.filter((item) => item.name.toLowerCase() !== clean.toLowerCase()),
        {
          id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: clean,
          ...filters,
        },
      ].slice(-MAX_PRESETS);
      writeStored(next);
      return next;
    });
  }, []);

  const removePreset = useCallback((id: string) => {
    setPresets((current) => {
      const next = current.filter((item) => item.id !== id);
      writeStored(next);
      return next;
    });
  }, []);

  return { presets, savePreset, removePreset };
}

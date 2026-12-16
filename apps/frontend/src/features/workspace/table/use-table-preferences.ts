import { useState } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';
import { DEFAULT_TABLE, parseTablePreferences, type TablePreferences } from './table-model';

const KEY = 'homora-table';

const saved = () => parseTablePreferences(readStorage(KEY));

/** The table's columns and sorting, kept in this browser. */
export function useTablePreferences() {
  const [preferences, setPreferences] = useState(saved);
  const update = (next: TablePreferences) => {
    setPreferences(next);
    writeStorage(KEY, JSON.stringify(next));
  };
  return { preferences, update, reset: () => update(DEFAULT_TABLE) };
}

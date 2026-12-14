import { useState } from 'react';
import { DEFAULT_TABLE, parseTablePreferences, type TablePreferences } from './table-model';

const KEY = 'homora-table';

function saved() {
  try {
    return parseTablePreferences(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_TABLE;
  }
}

/** The table's columns and sorting, kept in this browser. */
export function useTablePreferences() {
  const [preferences, setPreferences] = useState(saved);
  const update = (next: TablePreferences) => {
    setPreferences(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Preference only applies to this page session.
    }
  };
  return { preferences, update, reset: () => update(DEFAULT_TABLE) };
}

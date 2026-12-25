import { useCallback, useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';

const KEY = 'homora-recent-services';
export const MAX_RECENT = 5;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const read = (): string => readStorage(KEY) ?? '[]';

/** A service id, or the id of a palette command (`cmd:nav-agents`). */
export type RecentEntry = number | string;

const isEntry = (value: unknown): value is RecentEntry =>
  typeof value === 'number'
    ? Number.isSafeInteger(value) && value > 0
    : typeof value === 'string' && /^cmd:[\w-]{1,60}$/.test(value);

/** Parses the saved list defensively: only known shapes, no duplicates, at most MAX_RECENT. */
export function parseRecent(raw: string): RecentEntry[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((entry): entry is RecentEntry => isEntry(entry)))].slice(
      0,
      MAX_RECENT,
    );
  } catch {
    return [];
  }
}

// The raw string is the snapshot, so React compares by value and does not loop on new arrays.
let memo: { raw: string; ids: RecentEntry[] } = { raw: '[]', ids: [] };
function snapshot(): RecentEntry[] {
  const raw = read();
  if (raw !== memo.raw) memo = { raw, ids: parseRecent(raw) };
  return memo.ids;
}
const empty: RecentEntry[] = [];

/** Last services and commands used in the command palette, newest first, saved in this browser. */
export function useRecentServices() {
  const recent = useSyncExternalStore(subscribe, snapshot, () => empty);
  const remember = useCallback((id: RecentEntry) => {
    const next = [id, ...parseRecent(read()).filter((item) => item !== id)].slice(0, MAX_RECENT);
    writeStorage(KEY, JSON.stringify(next));
    listeners.forEach((listener) => listener());
  }, []);
  return { recent, remember };
}

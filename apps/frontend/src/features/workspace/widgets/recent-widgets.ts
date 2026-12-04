export type RecentEntry = { kind: 'local'; type: string } | { kind: 'connection'; id: number };

export const RECENT_STORAGE_KEY = 'homora.recentWidgets';

export const MAX_RECENT = 4;

export function readRecentWidgets(): RecentEntry[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentEntry =>
        typeof item === 'object' &&
        item !== null &&
        ((item.kind === 'local' && typeof item.type === 'string') ||
          (item.kind === 'connection' && typeof item.id === 'number')),
    );
  } catch {
    return [];
  }
}

export function recordRecentWidget(entry: RecentEntry): void {
  try {
    const current = readRecentWidgets().filter((item) =>
      entry.kind === 'local'
        ? !(item.kind === 'local' && item.type === entry.type)
        : !(item.kind === 'connection' && item.id === entry.id),
    );
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify([entry, ...current].slice(0, MAX_RECENT)),
    );
  } catch {
    // Ignore storage errors (private mode / restricted environments).
  }
}

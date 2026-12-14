import { getPlaygroundRuntime } from './runtime-mode';

const memoryLocal = new Map<string, string>();
const memorySession = new Map<string, string>();

const prefix = () => getPlaygroundRuntime()?.storagePrefix ?? '';
const keyOf = (key: string) => `${prefix()}${key}`;

function storageAvailable(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Reads a browser preference key, automatically namespaced in Playground mode. */
export function readStorage(key: string, kind: 'local' | 'session' = 'local'): string | null {
  const fullKey = keyOf(key);
  const fallback = kind === 'local' ? memoryLocal : memorySession;
  if (fallback.has(fullKey)) return fallback.get(fullKey) ?? null;
  const store = storageAvailable(kind);
  if (!store) return null;
  try {
    return store.getItem(fullKey);
  } catch {
    return null;
  }
}

/** Writes a browser preference key; falls back to memory and reports write errors in Playground. */
export function writeStorage(
  key: string,
  value: string,
  kind: 'local' | 'session' = 'local',
): boolean {
  const fullKey = keyOf(key);
  const fallback = kind === 'local' ? memoryLocal : memorySession;
  const store = storageAvailable(kind);
  if (!store) {
    fallback.set(fullKey, value);
    getPlaygroundRuntime()?.onStorageWriteFailed?.(new Error('Storage unavailable'));
    return false;
  }
  try {
    store.setItem(fullKey, value);
    fallback.delete(fullKey);
    return true;
  } catch (error) {
    fallback.set(fullKey, value);
    getPlaygroundRuntime()?.onStorageWriteFailed?.(error);
    return false;
  }
}

/** Removes a browser preference key from both web storage and the in-memory fallback. */
export function removeStorage(key: string, kind: 'local' | 'session' = 'local'): void {
  const fullKey = keyOf(key);
  const fallback = kind === 'local' ? memoryLocal : memorySession;
  fallback.delete(fullKey);
  const store = storageAvailable(kind);
  if (!store) return;
  try {
    store.removeItem(fullKey);
  } catch {
    // Ignore storage denial during cleanup.
  }
}

/** Removes every key owned by a namespace prefix (used by Playground reset). */
export function clearPrefixedStorage(namespacePrefix: string): void {
  if (!namespacePrefix) return;
  for (const map of [memoryLocal, memorySession]) {
    for (const key of map.keys()) {
      if (key.startsWith(namespacePrefix)) map.delete(key);
    }
  }
  for (const kind of ['local', 'session'] as const) {
    const store = storageAvailable(kind);
    if (!store) continue;
    try {
      const keys: string[] = [];
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        if (key && key.startsWith(namespacePrefix)) keys.push(key);
      }
      for (const key of keys) store.removeItem(key);
    } catch {
      // Ignore storage denial during cleanup.
    }
  }
}

/** Clears in-memory fallback caches (for tests and full Playground reset). */
export function resetMemoryStorage(): void {
  memoryLocal.clear();
  memorySession.clear();
}

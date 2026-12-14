const PREFIX = 'homora.toolbox.favorites.';

/** Stable scope for one account on this origin. The address itself is not the storage key. */
export function favoriteScope(email: string): string {
  const normalized = email.trim().toLowerCase();
  let hash = 2166136261;
  for (const char of normalized) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function keyFor(scope: string): string {
  return `${PREFIX}${scope}`;
}

function parseIds(raw: string | null, valid: ReadonlySet<string>): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const entry of parsed) {
      if (typeof entry !== 'string' || !valid.has(entry) || seen.has(entry)) continue;
      seen.add(entry);
      ids.push(entry);
    }
    return ids;
  } catch {
    return [];
  }
}

export type FavoriteRead = { ids: string[]; persistent: boolean };

/** Validated favorite ids for this account. Retired ids are dropped. Storage failures stay in memory. */
export function readFavorites(scope: string, validIds: readonly string[]): FavoriteRead {
  const valid = new Set(validIds);
  try {
    const ids = parseIds(localStorage.getItem(keyFor(scope)), valid);
    const raw = localStorage.getItem(keyFor(scope));
    if (raw !== null && raw !== JSON.stringify(ids)) writeFavorites(scope, ids);
    return { ids, persistent: true };
  } catch {
    return { ids: [], persistent: false };
  }
}

/** Writes ids only. Returns false when the browser refuses to store them. */
export function writeFavorites(scope: string, ids: readonly string[]): boolean {
  try {
    localStorage.setItem(keyFor(scope), JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}

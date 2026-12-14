import { useState } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';

const KEY = 'homora-theme-favorites';

function read(): string[] {
  try {
    const value: unknown = JSON.parse(readStorage(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Favorite themes of this browser. */
export function useThemeFavorites() {
  const [favorites, setFavorites] = useState(read);
  const toggle = (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    setFavorites(next);
    writeStorage(KEY, JSON.stringify(next));
  };
  return { favorites, toggle };
}

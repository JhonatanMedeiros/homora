import { useState } from 'react';

const KEY = 'homora-theme-favorites';

function read(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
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
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Kept until the page closes.
    }
  };
  return { favorites, toggle };
}

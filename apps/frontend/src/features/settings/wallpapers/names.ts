/** How the wallpaper editor names pictures and days. */
import type { LibraryEntry } from '@homora/shared';
import { t } from '@/i18n';

export const entryName = (library: readonly LibraryEntry[], id: string) => {
  const index = library.findIndex((entry) => entry.id === id);
  return library[index]?.label || t('wallpapers.unnamed', { number: index + 1 });
};

/** The day names of the reader's language; 2026-03-01 was a Sunday. */
export const weekdayName = (day: number) =>
  new Intl.DateTimeFormat(document.documentElement.lang || undefined, {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(Date.UTC(2026, 2, 1 + day));

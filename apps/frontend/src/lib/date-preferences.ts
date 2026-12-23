import { useSyncExternalStore } from 'react';
import { DATE_ORDERS, HOUR_FORMATS, isTimeZone, type DatePreferences } from '@homora/utils';
import { readStorage, writeStorage } from '@/lib/app-storage';

const KEYS = {
  dateOrder: 'homora-date-order',
  // The key the clock has always used, so the choice already made applies everywhere.
  hourFormat: 'homora-clock-hours',
  timeZone: 'homora-time-zone',
} as const;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const oneOf = <T extends string>(values: readonly T[], value: string | null, fallback: T) =>
  values.find((item) => item === value) ?? fallback;

export function readDatePreferences(): DatePreferences {
  const zone = readStorage(KEYS.timeZone) ?? '';
  return {
    dateOrder: oneOf(DATE_ORDERS, readStorage(KEYS.dateOrder), 'auto'),
    hourFormat: oneOf(HOUR_FORMATS, readStorage(KEYS.hourFormat), 'auto'),
    timeZone: isTimeZone(zone) ? zone : '',
  };
}

export function setDatePreference<K extends keyof DatePreferences>(
  name: K,
  value: DatePreferences[K],
) {
  writeStorage(KEYS[name], value);
  listeners.forEach((listener) => listener());
}

// A primitive snapshot, so `useSyncExternalStore` compares by value.
const snapshot = () => Object.values(readDatePreferences()).join('|');

/** Changes whenever a preference does; the app remounts on it, as it does on a language change. */
export const useDatePreferencesKey = () => useSyncExternalStore(subscribe, snapshot, snapshot);

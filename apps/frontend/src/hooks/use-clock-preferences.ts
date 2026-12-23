import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { isTimeZone, type ClockConfig } from '@homora/widgets/clock';
import { readStorage, writeStorage } from '@/lib/app-storage';

const KEYS = {
  timeZone: 'homora-clock-timezone',
  seconds: 'homora-clock-seconds',
  date: 'homora-clock-date',
} as const;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const read = (key: string): string | null => readStorage(key);

function write(key: string, value: string) {
  writeStorage(key, value);
  listeners.forEach((listener) => listener());
}

// One primitive snapshot, so `useSyncExternalStore` compares by value and never loops.
const snapshot = () => [read(KEYS.timeZone), read(KEYS.seconds), read(KEYS.date)].join('|');
const serverSnapshot = () => '||';

/** Browser-local clock preferences for the top bar: time zone, seconds and date. */
export function useClockPreferences() {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const preferences = useMemo<ClockConfig>(() => {
    const [zone, seconds, date] = raw.split('|');
    return {
      // The shared date preferences decide it.
      hourFormat: 'auto',
      timeZone: isTimeZone(zone) ? zone : '',
      seconds: seconds === 'on',
      date: date !== 'off',
    };
  }, [raw]);
  const setTimeZone = useCallback((value: string) => write(KEYS.timeZone, value), []);
  const setSeconds = useCallback((value: boolean) => write(KEYS.seconds, value ? 'on' : 'off'), []);
  const setDate = useCallback((value: boolean) => write(KEYS.date, value ? 'on' : 'off'), []);
  return { ...preferences, setTimeZone, setSeconds, setDate };
}

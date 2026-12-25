import { useCallback, useSyncExternalStore } from 'react';
import {
  THEME_MODES,
  nextSwitch,
  parseSchedule,
  resolveTheme,
  type Theme,
  type ThemeMode,
  type ThemeOverride,
  type ThemeSchedule,
} from '@/lib/theme-mode';
import { readStorage, removeStorage, writeStorage } from '@/lib/app-storage';

export type { Theme };
const MODE_KEY = 'homora-theme';
const SCHEDULE_KEY = 'homora-theme-schedule';
const OVERRIDE_KEY = 'homora-theme-override';
const RECHECK_MS = 60_000;
const SYSTEM_LIGHT = '(prefers-color-scheme: light)';

/** Nothing saved means the system theme, as before there were modes. */
const currentMode = (): ThemeMode =>
  THEME_MODES.find((mode) => mode === readStorage(MODE_KEY)) ?? 'system';
const currentSchedule = () => parseSchedule(readStorage(SCHEDULE_KEY));
const systemTheme = (): Theme => (matchMedia(SYSTEM_LIGHT).matches ? 'light' : 'dark');

function currentOverride(): ThemeOverride | null {
  try {
    return JSON.parse(readStorage(OVERRIDE_KEY) ?? 'null') as ThemeOverride | null;
  } catch {
    return null;
  }
}

const automaticTheme = () =>
  resolveTheme({
    mode: currentMode(),
    schedule: currentSchedule(),
    system: systemTheme(),
    override: currentOverride(),
    date: new Date(),
  });

function currentTheme(): Theme {
  const root = document.documentElement;
  if (root.classList.contains('dark')) return 'dark';
  if (root.dataset.theme === 'light') return 'light';
  return systemTheme();
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function apply() {
  const { theme, overridden } = automaticTheme();
  if (!overridden && currentOverride()) removeStorage(OVERRIDE_KEY);
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  notify();
}

const recheck = () => {
  if (document.visibilityState !== 'hidden') apply();
};
const onSystem = () => {
  if (currentMode() === 'system') apply();
};

/** Re-evaluates an automatic theme: over time, on return from sleep and on a system change. */
function watch() {
  const timer = setInterval(recheck, RECHECK_MS);
  document.addEventListener('visibilitychange', recheck);
  window.addEventListener('focus', recheck);
  const media = matchMedia(SYSTEM_LIGHT);
  media.addEventListener?.('change', onSystem);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', recheck);
    window.removeEventListener('focus', recheck);
    media.removeEventListener?.('change', onSystem);
  };
}

let stopWatching: (() => void) | null = null;

/** Applies the saved theme (or system theme) before initial rendering. */
export function initTheme() {
  stopWatching?.();
  apply();
  stopWatching = watch();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const scheduledOverrideUntil = () =>
  currentMode() === 'schedule' ? (currentOverride()?.until ?? null) : null;
const scheduledChange = () =>
  currentMode() === 'schedule' ? nextSwitch(currentSchedule(), new Date()) : null;

export function useScheduledTheme() {
  const overrideUntil = useSyncExternalStore(subscribe, scheduledOverrideUntil);
  const nextChange = useSyncExternalStore(subscribe, scheduledChange);
  return { overrideUntil, nextChange };
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => 'dark' as Theme);
  const mode = useSyncExternalStore(subscribe, currentMode, () => 'system' as ThemeMode);
  const lightAt = useSyncExternalStore(subscribe, () => currentSchedule().light);
  const darkAt = useSyncExternalStore(subscribe, () => currentSchedule().dark);

  const setMode = useCallback((next: ThemeMode) => {
    removeStorage(OVERRIDE_KEY);
    writeStorage(MODE_KEY, next);
    apply();
  }, []);
  const setSchedule = useCallback((next: ThemeSchedule) => {
    removeStorage(OVERRIDE_KEY);
    writeStorage(SCHEDULE_KEY, JSON.stringify(next));
    apply();
  }, []);
  /** A fixed theme flips; an automatic one is overridden until it would next change. */
  const toggleTheme = useCallback(() => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    const active = currentMode();
    if (active === 'light' || active === 'dark') return setMode(next);
    const date = new Date();
    const schedule = currentSchedule();
    const base = resolveTheme({
      mode: active,
      schedule,
      system: systemTheme(),
      override: null,
      date,
    }).theme;
    const until = active === 'schedule' ? nextSwitch(schedule, date) : null;
    if (next === base) removeStorage(OVERRIDE_KEY);
    else writeStorage(OVERRIDE_KEY, JSON.stringify({ theme: next, base, until }));
    apply();
    if (active === 'schedule') return { theme: currentTheme(), until: scheduledOverrideUntil() };
  }, [setMode]);
  return {
    theme,
    mode,
    schedule: { light: lightAt, dark: darkAt },
    setMode,
    setSchedule,
    toggleTheme,
  };
}

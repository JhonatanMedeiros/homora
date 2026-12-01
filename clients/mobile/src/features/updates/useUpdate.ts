import Constants from 'expo-constants';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { readText, writeText } from '../../data/files';
import {
  isDue,
  isNewer,
  LATEST_RELEASE_URL,
  parseUpdateCheck,
  readRelease,
  type UpdateCheck,
} from './release';

const FILE = 'update.json';
const TIMEOUT_MS = 10_000;

/** A build of one's own has no release to compare with. */
const installed =
  Constants.expoConfig?.extra?.release === true ? Constants.expoConfig.version : undefined;

let check: UpdateCheck | undefined;
const listeners = new Set<() => void>();
const current = () => (check ??= parseUpdateCheck(readText(FILE)));

function keep(next: UpdateCheck) {
  check = next;
  writeText(FILE, JSON.stringify(next));
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/**
 * Asks GitHub for the latest release. The request carries nothing about the phone or its server;
 * a failure keeps what was known until the next day.
 */
async function askWhenDue() {
  if (!installed || !isDue(current(), Date.now())) return;
  keep({ ...current(), checkedAt: Date.now() });
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(LATEST_RELEASE_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      credentials: 'omit',
      signal: abort.signal,
    });
    if (response.ok) keep({ ...current(), release: readRelease(await response.json()) });
  } catch (error) {
    console.warn('Could not look for a newer version', error);
  } finally {
    clearTimeout(timer);
  }
}

/** The newer release, if any, and whether its notice was closed. */
export function useUpdate() {
  const { release, dismissed } = useSyncExternalStore(subscribe, current);

  useEffect(() => {
    const ask = () => {
      if (AppState.currentState === 'active') void askWhenDue();
    };
    ask();
    const subscription = AppState.addEventListener('change', ask);
    return () => subscription.remove();
  }, []);

  const newer = release && installed && isNewer(release.version, installed) ? release : null;
  return {
    release: newer,
    dismissed: newer !== null && newer.version === dismissed,
    dismiss: () => keep({ ...current(), dismissed: newer?.version ?? null }),
  };
}

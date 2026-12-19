import { DEFAULT_APPEARANCE, parseAppearance } from '@homora/shared';
import { isRecord } from '@homora/utils';
import { clearPrefixedStorage } from '@/lib/app-storage';
import {
  MAX_OBSERVATIONS_PER_SERVICE,
  SCENARIO_IDS,
  type ScenarioId,
  type ScenarioState,
} from '../types';

export const PLAYGROUND_STORAGE_PREFIX = 'homora-playground:v1:';
export const PERSISTENCE_VERSION = 1;
export const PERSISTENCE_KEY = `${PLAYGROUND_STORAGE_PREFIX}state`;
export const RESET_EPOCH_KEY = `${PLAYGROUND_STORAGE_PREFIX}reset-epoch`;

export type PersistedPlaygroundState = {
  version: typeof PERSISTENCE_VERSION;
  resetEpoch: number;
  activeScenario: ScenarioId;
  tourDismissed: boolean;
  scenarios: Partial<Record<ScenarioId, ScenarioState>>;
};

export type LoadPersistenceResult =
  | { status: 'empty'; resetEpoch: number }
  | { status: 'ok'; data: PersistedPlaygroundState }
  | { status: 'corrupted'; resetEpoch: number; reason: string };

export type SavePersistenceResult =
  | { ok: true }
  | { ok: false; reason: 'denied' | 'quota' | 'stale-epoch'; error?: unknown };

const VALID_SCENARIOS = new Set<string>(SCENARIO_IDS);

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readResetEpoch(): number {
  const storage = getLocalStorage();
  if (!storage) return 0;
  try {
    const raw = storage.getItem(RESET_EPOCH_KEY);
    const num = Number(raw);
    return Number.isSafeInteger(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

function isValidScenarioState(id: ScenarioId, value: unknown): value is ScenarioState {
  if (!isRecord(value)) return false;
  if (value.id !== id) return false;
  if (!Array.isArray(value.pages) || value.pages.length === 0) return false;
  if (!Array.isArray(value.groups) || !Array.isArray(value.services)) return false;
  if (!isRecord(value.statuses) || !isRecord(value.observations)) return false;
  if (!Array.isArray(value.incidents) || !Array.isArray(value.pageWidgets)) return false;
  if (typeof value.nextId !== 'number' || !Number.isFinite(value.nextId)) return false;
  const parsedAppearance = parseAppearance(value.appearance);
  if (!parsedAppearance) return false;
  return true;
}

/** Bounds retained observations and strips any image background before writing to storage. */
function sanitizeScenarioForStorage(state: ScenarioState): ScenarioState {
  const boundedObservations: ScenarioState['observations'] = {};
  for (const [key, list] of Object.entries(state.observations)) {
    boundedObservations[Number(key)] = Array.isArray(list)
      ? list.slice(-MAX_OBSERVATIONS_PER_SERVICE)
      : [];
  }
  const safeAppearance = parseAppearance(state.appearance) ?? { ...DEFAULT_APPEARANCE };
  return {
    ...state,
    appearance: { ...safeAppearance, image: null },
    observations: boundedObservations,
  };
}

/**
 * Loads and validates the versioned Playground snapshot from browser storage.
 * Gracefully handles missing, denied, malformed, or wrong-version records.
 */
export function loadPlaygroundPersistence(): LoadPersistenceResult {
  const epoch = readResetEpoch();
  const storage = getLocalStorage();
  if (!storage) return { status: 'empty', resetEpoch: epoch };

  let raw: string | null;
  try {
    raw = storage.getItem(PERSISTENCE_KEY);
  } catch {
    return { status: 'empty', resetEpoch: epoch };
  }

  if (raw === null) return { status: 'empty', resetEpoch: epoch };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupted', resetEpoch: epoch, reason: 'invalid-json' };
  }

  if (!isRecord(parsed) || parsed.version !== PERSISTENCE_VERSION) {
    return { status: 'corrupted', resetEpoch: epoch, reason: 'invalid-version' };
  }

  if (typeof parsed.activeScenario !== 'string' || !VALID_SCENARIOS.has(parsed.activeScenario)) {
    return { status: 'corrupted', resetEpoch: epoch, reason: 'invalid-scenario' };
  }

  if (!isRecord(parsed.scenarios)) {
    return { status: 'corrupted', resetEpoch: epoch, reason: 'invalid-scenarios-map' };
  }

  const scenarios: Partial<Record<ScenarioId, ScenarioState>> = {};
  for (const [key, value] of Object.entries(parsed.scenarios)) {
    if (!VALID_SCENARIOS.has(key)) continue;
    const scenarioId = key as ScenarioId;
    if (!isValidScenarioState(scenarioId, value)) {
      return { status: 'corrupted', resetEpoch: epoch, reason: `invalid-state:${scenarioId}` };
    }
    scenarios[scenarioId] = sanitizeScenarioForStorage(value);
  }

  const storedEpoch =
    typeof parsed.resetEpoch === 'number' && Number.isSafeInteger(parsed.resetEpoch)
      ? parsed.resetEpoch
      : 0;
  if (storedEpoch < epoch) {
    return { status: 'empty', resetEpoch: epoch };
  }

  return {
    status: 'ok',
    data: {
      version: PERSISTENCE_VERSION,
      resetEpoch: Math.max(storedEpoch, epoch),
      activeScenario: parsed.activeScenario as ScenarioId,
      tourDismissed: parsed.tourDismissed === true,
      scenarios,
    },
  };
}

/**
 * Persists the versioned Playground snapshot. Checks the reset epoch first so a stale tab can
 * never silently repopulate records cleared by another tab, and reports quota/denial honestly.
 */
export function savePlaygroundPersistence(
  payload: Omit<PersistedPlaygroundState, 'version'>,
): SavePersistenceResult {
  const storage = getLocalStorage();
  if (!storage) return { ok: false, reason: 'denied' };

  const currentEpoch = readResetEpoch();
  if (payload.resetEpoch < currentEpoch) {
    return { ok: false, reason: 'stale-epoch' };
  }

  const sanitized: Partial<Record<ScenarioId, ScenarioState>> = {};
  for (const [key, state] of Object.entries(payload.scenarios)) {
    if (state) sanitized[key as ScenarioId] = sanitizeScenarioForStorage(state);
  }

  const envelope: PersistedPlaygroundState = {
    version: PERSISTENCE_VERSION,
    resetEpoch: payload.resetEpoch,
    activeScenario: payload.activeScenario,
    tourDismissed: payload.tourDismissed,
    scenarios: sanitized,
  };

  try {
    storage.setItem(PERSISTENCE_KEY, JSON.stringify(envelope));
    return { ok: true };
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014);
    return { ok: false, reason: isQuota ? 'quota' : 'denied', error };
  }
}

/**
 * Clears ONLY Playground-owned browser records (`homora-playground:v1:*`) and bumps the reset
 * epoch so stale tabs cannot overwrite the cleared state. Returns the new epoch.
 */
export function clearAllPlaygroundPersistence(): number {
  const nextEpoch = readResetEpoch() + 1;
  clearPrefixedStorage(PLAYGROUND_STORAGE_PREFIX);
  const storage = getLocalStorage();
  if (storage) {
    try {
      storage.setItem(RESET_EPOCH_KEY, String(nextEpoch));
    } catch {
      // Ignore storage denial during reset.
    }
  }
  return nextEpoch;
}

import { z } from 'zod';
import { newId } from './ids';
import { presetProfile } from './profiles/index';
import { scheduleSchema, type TvRule } from './scheduling/index';
import {
  defaultPrivacy,
  NAME_MAX,
  profileSchema,
  type TvPrivacy,
  type TvProfile,
} from './profiles/index';

/**
 * The profiles this browser keeps: preferences and references only. Nothing read from the server,
 * and no credential, goes in, because only what the schema names is written.
 */
export const STORE_VERSION = 1;
export const PROFILES_MAX = 20;
/** A whole store is far smaller; anything larger was not written by Homora. */
const STORED_MAX = 512 * 1024;

export type TvStore = { preferred: string | null; profiles: TvProfile[]; schedule: TvRule[] };
export const EMPTY_STORE: TvStore = { preferred: null, profiles: [], schedule: [] };

/** Why what was stored could not be used as it was. */
export type StoreProblem = 'corrupt' | 'newer' | 'unavailable';
export type Loaded = { store: TvStore; problem: StoreProblem | null };

export const storeKey = (installationId: string, accountId: string) =>
  `homora-tv:${installationId}:${accountId}`;
/** Where what could not be read is put aside, so that recovering never destroys it. */
export const backupKey = (key: string) => `${key}:unreadable`;

const envelope = z.object({
  version: z.number().int(),
  preferred: z.unknown(),
  profiles: z.array(z.unknown()).max(PROFILES_MAX),
  schedule: z.unknown().optional(),
});

/** Upgrades of older stores, by the version they start from. Version 1 is the first one. */
const MIGRATIONS: Record<number, (stored: unknown) => unknown> = {};

function migrate(stored: unknown): unknown {
  let current = stored;
  for (;;) {
    const version = envelope.shape.version.safeParse((current as { version?: unknown })?.version);
    const step = version.success ? MIGRATIONS[version.data] : undefined;
    if (!step) return current;
    current = step(current);
  }
}

function parseStored(raw: string): { store: TvStore; complete: boolean } | 'newer' | 'corrupt' {
  if (raw.length > STORED_MAX) return 'corrupt';
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return 'corrupt';
  }
  const migrated = migrate(json) as { version?: unknown } | null;
  if (typeof migrated?.version === 'number' && migrated.version > STORE_VERSION) return 'newer';
  const parsed = envelope.safeParse(migrated);
  if (!parsed.success || parsed.data.version !== STORE_VERSION) return 'corrupt';
  // One unreadable profile does not cost the others.
  const profiles = parsed.data.profiles.flatMap((item) => {
    const profile = profileSchema.safeParse(item);
    return profile.success ? [profile.data] : [];
  });
  const preferred = profiles.find((profile) => profile.id === parsed.data.preferred)?.id ?? null;
  const schedule = scheduleSchema.safeParse(parsed.data.schedule ?? []);
  return {
    store: { preferred, profiles, schedule: schedule.success ? schedule.data : [] },
    complete: schedule.success && profiles.length === parsed.data.profiles.length,
  };
}

export function loadStore(storage: Storage, key: string): Loaded {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return { store: EMPTY_STORE, problem: null };
    const parsed = parseStored(raw);
    // A newer Homora wrote it: leave it exactly as it is.
    if (parsed === 'newer') return { store: EMPTY_STORE, problem: 'newer' };
    if (parsed === 'corrupt') {
      storage.setItem(backupKey(key), raw);
      storage.removeItem(key);
      return { store: EMPTY_STORE, problem: 'corrupt' };
    }
    if (!parsed.complete) storage.setItem(backupKey(key), raw);
    return { store: parsed.store, problem: parsed.complete ? null : 'corrupt' };
  } catch {
    return { store: EMPTY_STORE, problem: 'unavailable' };
  }
}

/** False when the browser would not keep it. */
export function saveStore(storage: Storage, key: string, store: TvStore): boolean {
  try {
    const profiles = store.profiles.map((profile) => profileSchema.parse(profile));
    const schedule = scheduleSchema.parse(store.schedule);
    storage.setItem(
      key,
      JSON.stringify({ version: STORE_VERSION, preferred: store.preferred, profiles, schedule }),
    );
    return true;
  } catch {
    return false;
  }
}

/** A name no other profile has, such as "Office (2)". */
export function freeName(store: TvStore, wanted: string): string {
  const taken = new Set(store.profiles.map((profile) => profile.name));
  const base = wanted.trim().slice(0, NAME_MAX) || '1';
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base.slice(0, NAME_MAX - 5)} (${n})`;
  return name;
}

export const isFull = (store: TvStore) => store.profiles.length >= PROFILES_MAX;

/** Adds a copy under its own id and a free name; a full store is left as it is. */
export function addProfile(store: TvStore, profile: TvProfile): { store: TvStore; id: string } {
  if (isFull(store)) return { store, id: profile.id };
  const added = { ...structuredClone(profile), id: newId(), name: freeName(store, profile.name) };
  return { store: { ...store, profiles: [...store.profiles, added] }, id: added.id };
}

export const replaceProfile = (store: TvStore, profile: TvProfile): TvStore => ({
  ...store,
  profiles: store.profiles.map((item) => (item.id === profile.id ? profile : item)),
});

export function renameProfile(store: TvStore, id: string, name: string): TvStore {
  const profile = store.profiles.find((item) => item.id === id);
  if (!profile || !name.trim() || name.trim() === profile.name) return store;
  const others = { ...store, profiles: store.profiles.filter((item) => item.id !== id) };
  return replaceProfile(store, { ...profile, name: freeName(others, name) });
}

export const deleteProfile = (store: TvStore, id: string): TvStore => ({
  schedule: store.schedule.filter((rule) => rule.profileId !== id),
  preferred: store.preferred === id ? null : store.preferred,
  profiles: store.profiles.filter((profile) => profile.id !== id),
});

/** Back to its preset's screens and the safe defaults, keeping its name. */
export function resetProfile(store: TvStore, id: string): TvStore {
  const profile = store.profiles.find((item) => item.id === id);
  if (!profile) return store;
  return replaceProfile(store, { ...presetProfile(profile.preset, profile.name), id });
}

/**
 * The privacy of a temporary presentation: Shared, keeping everything the preferred profile
 * leaves out. It is never more open than either.
 */
export function temporaryPrivacy(store: TvStore): TvPrivacy {
  const preferred = store.profiles.find((profile) => profile.id === store.preferred)?.privacy;
  if (!preferred) return defaultPrivacy();
  const discreet = preferred.mode === 'discreet';
  return {
    ...defaultPrivacy(),
    mode: discreet ? 'discreet' : 'shared',
    showNames: discreet && preferred.showNames,
    pages: preferred.pages,
    excludedGroups: preferred.excludedGroups,
    excludedMonitors: preferred.excludedMonitors,
    aliases: preferred.aliases,
  };
}

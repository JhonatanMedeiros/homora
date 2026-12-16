// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { presetProfile } from './profiles/presets';
import {
  addProfile,
  backupKey,
  deleteProfile,
  EMPTY_STORE,
  loadStore,
  renameProfile,
  resetProfile,
  saveStore,
  storeKey,
  temporaryPrivacy,
} from './store';

const key = storeKey('installation', 'account');
const saved = () => addProfile(EMPTY_STORE, presetProfile('custom', 'Office'));

beforeEach(() => localStorage.clear());

describe('profiles kept in the browser', () => {
  it('keeps them apart by installation and account', () => {
    saveStore(localStorage, key, saved().store);
    expect(loadStore(localStorage, key).store.profiles).toHaveLength(1);
    expect(loadStore(localStorage, storeKey('other', 'account')).store.profiles).toEqual([]);
    expect(loadStore(localStorage, storeKey('installation', 'other')).store.profiles).toEqual([]);
  });

  it('writes only what the schema names', () => {
    const { store } = saved();
    const dirty = {
      ...store,
      profiles: [{ ...store.profiles[0]!, token: 'synthetic-secret', payload: [1] }],
    };
    saveStore(localStorage, key, dirty);
    expect(localStorage.getItem(key)).not.toMatch(/synthetic-secret|payload/);
  });

  it('puts unreadable data aside and starts empty', () => {
    localStorage.setItem(key, '{not json');
    expect(loadStore(localStorage, key)).toMatchObject({ problem: 'corrupt', store: EMPTY_STORE });
    expect(localStorage.getItem(backupKey(key))).toBe('{not json');
  });

  it('keeps the readable profiles when one is not', () => {
    const { store } = saved();
    const stored = { version: 1, preferred: null, profiles: [...store.profiles, { id: 'bad' }] };
    localStorage.setItem(key, JSON.stringify(stored));
    const loaded = loadStore(localStorage, key);
    expect(loaded.problem).toBe('corrupt');
    expect(loaded.store.profiles.map((profile) => profile.name)).toEqual(['Office']);
  });

  it('leaves a newer version untouched', () => {
    const newer = JSON.stringify({ version: 2, preferred: null, profiles: [] });
    localStorage.setItem(key, newer);
    expect(loadStore(localStorage, key).problem).toBe('newer');
    expect(localStorage.getItem(key)).toBe(newer);
  });

  it('says when the browser keeps nothing', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(loadStore(blocked, key).problem).toBe('unavailable');
    expect(saveStore(blocked, key, EMPTY_STORE)).toBe(false);
  });

  it('copies under another name, renames, resets and deletes', () => {
    const first = saved();
    const second = addProfile(first.store, first.store.profiles[0]!);
    expect(second.store.profiles.map((profile) => profile.name)).toEqual(['Office', 'Office (2)']);
    const renamed = renameProfile(second.store, second.id, 'Office');
    expect(renamed.profiles[1]!.name).toBe('Office (2)');
    const changed = {
      ...first.store,
      profiles: [{ ...first.store.profiles[0]!, playlist: [] }],
    };
    expect(resetProfile(changed, first.id).profiles[0]!.playlist).toHaveLength(2);
    const preferred = { ...first.store, preferred: first.id };
    expect(deleteProfile(preferred, first.id)).toEqual(EMPTY_STORE);
  });

  it('opens a temporary presentation no wider than the preferred profile', () => {
    const { store, id } = saved();
    const profile = store.profiles[0]!;
    const excluded = [{ id: 3, name: 'Router' }];
    const preferred = {
      preferred: id,
      schedule: [],
      profiles: [
        {
          ...profile,
          privacy: {
            ...profile.privacy,
            mode: 'technical' as const,
            details: ['addresses' as const],
            excludedMonitors: excluded,
          },
        },
      ],
    };
    expect(temporaryPrivacy(preferred)).toMatchObject({
      mode: 'shared',
      details: [],
      excludedMonitors: excluded,
    });
    expect(temporaryPrivacy(EMPTY_STORE).mode).toBe('shared');
  });
});

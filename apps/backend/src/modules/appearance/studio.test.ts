import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_THEME_SETTINGS,
  type AppearanceStudio,
  type AssetFacts,
  type ThemeSettings,
} from '@homora/shared';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';
import { createAssetStore } from './asset-store.js';
import { processBackgroundImage } from './background-image.js';

const dirs: string[] = [];
afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const picture = (color: string) =>
  sharp({ create: { width: 64, height: 48, channels: 3, background: color } })
    .png()
    .toBuffer();

async function setup() {
  const dir = await mkdtemp(join(tmpdir(), 'homora-studio-'));
  dirs.push(dir);
  const backgroundPath = join(dir, 'homora.sqlite.background');
  const assetsPath = join(dir, 'homora.sqlite.assets');
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, [], undefined, {
    backgroundPath,
    assetsPath,
  });
  const headers = { origin: 'http://localhost:5173', cookie };
  const studio = async () =>
    (
      await app.inject({ method: 'GET', url: '/api/appearance/studio', headers })
    ).json<AppearanceStudio>();
  const change = (revision: number, settings: ThemeSettings) =>
    app.inject({
      method: 'POST',
      url: '/api/appearance/changes',
      headers,
      payload: { revision, operations: [{ type: 'set-own', settings }] },
    });
  const stage = async (color: string) =>
    app.inject({
      method: 'POST',
      url: '/api/appearance/assets/wallpapers',
      headers: { ...headers, 'content-type': 'image/png' },
      payload: await picture(color),
    });
  const stagedId = async (color: string) =>
    (await stage(color)).json<{ asset: AssetFacts }>().asset.id;
  const served = async (id: string) =>
    (await app.inject({ method: 'GET', url: `/api/appearance/background/${id}.webp`, headers }))
      .statusCode;
  const legacyUpload = async (color: string) =>
    app.inject({
      method: 'PUT',
      url: '/api/appearance/background',
      headers: { ...headers, 'content-type': 'image/png' },
      payload: await picture(color),
    });
  return {
    app,
    headers,
    database,
    backgroundPath,
    assetsPath,
    studio,
    change,
    stage,
    stagedId,
    served,
    legacyUpload,
  };
}

const withWallpaper = (asset: string, dim = 80): ThemeSettings => ({
  ...DEFAULT_THEME_SETTINGS,
  wallpaper: { asset, position: 'fill', dim },
});

describe('theme studio API', () => {
  it('requires a session', async () => {
    const { app } = await setup();
    await Promise.all(
      (
        [
          ['GET', '/api/appearance/studio'],
          ['POST', '/api/appearance/changes'],
          ['POST', '/api/appearance/assets/wallpapers'],
        ] as const
      ).map(async ([method, url]) => {
        const response = await app.inject({
          method,
          url,
          headers: { origin: 'http://localhost:5173' },
        });
        expect(response.statusCode, url).toBe(401);
      }),
    );
  });

  it('saves a change and refuses one made on an older revision', async () => {
    const { studio, change } = await setup();
    const before = await studio();
    expect(before).toEqual({ revision: 0, state: { own: DEFAULT_THEME_SETTINGS }, assets: [] });
    const next = { ...DEFAULT_THEME_SETTINGS, surface: 'cool' as const, radius: 'round' as const };
    const saved = await change(before.revision, next);
    expect(saved.statusCode).toBe(200);
    expect(saved.json<AppearanceStudio>()).toMatchObject({ revision: 1, state: { own: next } });

    const stale = await change(before.revision, DEFAULT_THEME_SETTINGS);
    expect(stale.statusCode).toBe(409);
    expect(stale.json().code).toBe('appearance-stale');
    expect((await studio()).state.own).toEqual(next);
  });

  it('counts a save from the older Settings editor as a change too', async () => {
    const { app, headers, studio, change } = await setup();
    await app.inject({ method: 'DELETE', url: '/api/appearance', headers });
    expect((await studio()).revision).toBe(1);
    expect((await change(0, DEFAULT_THEME_SETTINGS)).statusCode).toBe(409);
  });

  it('writes nothing when the change is unreadable or names a missing picture', async () => {
    const { studio, change } = await setup();
    const unreadable = await change(0, {
      ...DEFAULT_THEME_SETTINGS,
      accent: 'custom',
      customAccent: '#ffee00',
    });
    expect(unreadable.statusCode).toBe(422);
    expect(unreadable.json()).toMatchObject({
      code: 'appearance-contrast',
      issues: [{ target: 'default' }],
    });
    const missing = await change(0, withWallpaper('c'.repeat(32)));
    expect(missing.statusCode).toBe(422);
    expect(missing.json().code).toBe('appearance-asset-missing');
    expect((await studio()).revision).toBe(0);
  });

  it('keeps an upload aside until a save uses it, and leaves the look alone before that', async () => {
    const { app, headers, studio, change, stagedId, served, assetsPath } = await setup();
    const id = await stagedId('#556677');
    expect(await served(id)).toBe(200);
    expect((await studio()).state.own.wallpaper).toBeNull();

    expect((await change(0, withWallpaper(id))).statusCode).toBe(200);
    expect(await readdir(assetsPath)).toEqual([`${id}.webp`]);
    const read = await app.inject({ method: 'GET', url: '/api/appearance', headers });
    expect(read.json().appearance.image).toMatchObject({ name: `${id}.webp`, dim: 80 });
    expect((await studio()).assets).toMatchObject([{ id }]);
  });

  it('adopts the background of an earlier release and removes its file once replaced', async () => {
    const { studio, change, stagedId, served, legacyUpload, backgroundPath } = await setup();
    expect((await legacyUpload('#556677')).statusCode).toBe(200);
    const { state, revision } = await studio();
    const legacy = state.own.wallpaper!;

    // Editing how it is shown keeps the very same file.
    const dimmed = { ...state.own, wallpaper: { ...legacy, dim: 80 } };
    expect((await change(revision, dimmed)).statusCode).toBe(200);
    await expect(stat(backgroundPath)).resolves.toBeDefined();
    expect(await served(legacy.asset)).toBe(200);

    const replacement = await stagedId('#445566');
    expect((await change(revision + 1, withWallpaper(replacement))).statusCode).toBe(200);
    await expect(stat(backgroundPath)).rejects.toThrow('ENOENT');
    expect(await served(legacy.asset)).toBe(404);
  });

  it('refuses a file that is not a picture and stores nothing', async () => {
    const { app, headers, assetsPath } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/api/appearance/assets/wallpapers',
      headers: { ...headers, 'content-type': 'application/octet-stream' },
      payload: Buffer.from('<svg/>'),
    });
    expect(response.statusCode).toBe(415);
    await expect(stat(assetsPath)).rejects.toThrow('ENOENT');
  });
});

describe('staged uploads', () => {
  it('are removed when nobody saved them within a day', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'homora-staged-'));
    dirs.push(dir);
    const database = createDatabase(':memory:');
    let now = 1_000;
    const store = createAssetStore(getSqliteHandle(database.db), dir, () => now);
    const abandoned = await store.stage(await processBackgroundImage(await picture('#111111')));
    const saved = await store.stage(await processBackgroundImage(await picture('#222222')));
    store.keep([saved.id]);
    now += 25 * 60 * 60 * 1000;
    await store.purgeStaged();
    expect(store.facts(abandoned.id)).toBeUndefined();
    expect(await readdir(dir)).toEqual([`${saved.id}.webp`]);
  });

  it('never writes outside its directory', async () => {
    const database = createDatabase(':memory:');
    const store = createAssetStore(getSqliteHandle(database.db), '/nonexistent');
    await expect(store.read('../../etc/passwd')).resolves.toBeNull();
  });
});

it('keeps the default appearance untouched by opening the studio', async () => {
  const { app, headers, studio } = await setup();
  await studio();
  const read = await app.inject({ method: 'GET', url: '/api/appearance', headers });
  expect(read.json()).toEqual({ appearance: DEFAULT_APPEARANCE });
});

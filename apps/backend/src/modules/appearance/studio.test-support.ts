import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, vi } from 'vitest';
import { createDatabase } from '@homora/db';
import {
  DEFAULT_THEME_SETTINGS,
  type AppearanceStudio,
  type AssetFacts,
  type ThemeSettings,
} from '@homora/shared';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';

export const dirs: string[] = [];
afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

export const picture = (color: string) =>
  sharp({ create: { width: 64, height: 48, channels: 3, background: color } })
    .png()
    .toBuffer();

export async function setup() {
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

export const withWallpaper = (asset: string, dim = 80): ThemeSettings => ({
  ...DEFAULT_THEME_SETTINGS,
  wallpaper: { asset, position: 'fill', dim },
});

import { readdir } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
  DEFAULT_THEME_SETTINGS,
  type AppearanceOperation,
  type AppearanceStudio,
  type Personalization,
  type WallpaperPlan,
} from '@homora/shared';
import { getSqliteHandle } from '@homora/db';
import { setup, withWallpaper } from './studio.test-support.js';

const choice = (asset: string) => ({ asset, position: 'fill' as const, dim: 80 });
const planOf = (asset: string, patch: Partial<WallpaperPlan> = {}): WallpaperPlan => ({
  rules: [{ when: { type: 'daylight', phase: 'night' }, wallpapers: [choice(asset)] }],
  fallback: null,
  timeZone: 'browser',
  hemisphere: 'north',
  dayStart: '07:00',
  dayEnd: '19:00',
  ...patch,
});

async function library() {
  const context = await setup();
  const { app, headers, studio } = context;
  const save = async (...operations: AppearanceOperation[]) =>
    app.inject({
      method: 'POST',
      url: '/api/appearance/changes',
      headers,
      payload: { revision: (await studio()).revision, operations },
    });
  const shown = async () =>
    (await app.inject({ method: 'GET', url: '/api/appearance', headers })).json<{
      personalization?: Personalization;
    }>().personalization;
  const page = (name: string) =>
    Number(
      getSqliteHandle(context.database.db)
        .prepare('INSERT INTO pages(name, position) VALUES(?, 9)')
        .run(name).lastInsertRowid,
    );
  /** A new library picture with a name. */
  const add = async (color: string, label: string) => {
    const id = await context.stagedId(color);
    const { state } = await studio();
    await save({ type: 'set-library', entries: [...state.library, { id, label }] });
    return id;
  };
  return { ...context, save, shown, page, add };
}

it('keeps the current background in the library and leaves it on screen', async () => {
  const { legacyUpload, studio, shown } = await library();
  await legacyUpload('#556677');
  const before = await studio();
  expect(before.state.library).toEqual([{ id: before.state.own.wallpaper!.asset, label: '' }]);
  expect(before.assets.map((asset) => asset.id)).toEqual([before.state.own.wallpaper!.asset]);
  expect(before.state.own.wallpaper).not.toBeNull();
  expect(await shown()).toBeUndefined();
});

it('orders and names the library, and deletes only pictures nothing shows', async () => {
  const { add, save, studio, served, assetsPath } = await library();
  const first = await add('#556677', 'Dawn');
  const second = await add('#665544', 'Dusk');
  await save({
    type: 'set-library',
    entries: [
      { id: second, label: 'Evening' },
      { id: first, label: 'Dawn' },
    ],
  });
  expect((await studio()).state.library).toEqual([
    { id: second, label: 'Evening' },
    { id: first, label: 'Dawn' },
  ]);

  await save({ type: 'set-own', settings: withWallpaper(first) });
  const refused = await save({ type: 'set-library', entries: [{ id: second, label: 'Evening' }] });
  expect(refused.statusCode).toBe(409);
  expect(refused.json<{ code: string }>().code).toBe('wallpaper-in-use');

  const deleted = await save({ type: 'set-library', entries: [{ id: first, label: 'Dawn' }] });
  expect(deleted.statusCode).toBe(200);
  expect(await served(second)).toBe(404);
  expect(await readdir(assetsPath)).toEqual([`${first}.webp`]);
});

it('gives screens the installation schedule and keeps its pictures in use', async () => {
  const { add, save, shown, studio } = await library();
  const night = await add('#556677', 'Night');
  const plan = planOf(night, { weatherWidgetId: 99 });
  expect((await save({ type: 'set-wallpaper-plan', pageId: null, plan })).statusCode).toBe(200);

  const personalization = await shown();
  expect(personalization?.wallpapers?.plan).toEqual(plan);
  expect(personalization?.wallpapers?.assets.map((asset) => asset.id)).toEqual([night]);
  // Nothing was ever fetched for that widget, so there is no reading to offer.
  expect(personalization?.wallpapers?.weather).toBeUndefined();

  expect((await save({ type: 'set-library', entries: [] })).statusCode).toBe(409);
  await save({ type: 'set-wallpaper-plan', pageId: null, plan: null });
  expect(await shown()).toBeUndefined();
  expect((await save({ type: 'set-library', entries: [] })).statusCode).toBe(200);
  expect((await studio()).state.library).toEqual([]);
});

it('keeps the schedule of a page when its look changes, and drops it with the page', async () => {
  const { add, save, shown, studio, page, database } = await library();
  const night = await add('#556677', 'Night');
  const own = await add('#665544', 'Lab');
  const media = page('Media');
  const lab = page('Lab');
  await save(
    { type: 'set-wallpaper-plan', pageId: null, plan: planOf(night) },
    { type: 'set-wallpaper-plan', pageId: media, plan: planOf(own) },
    { type: 'set-page', pageId: lab, themeId: null, overrides: { wallpaper: choice(own) } },
  );

  const schedules = (await shown())?.wallpapers;
  expect(schedules?.pages).toEqual({ [media]: planOf(own), [lab]: null });

  await save({ type: 'set-page', pageId: media, themeId: null, overrides: { blur: true } });
  expect((await studio()).state.pages.find((current) => current.pageId === media)?.plan).toEqual(
    planOf(own),
  );

  getSqliteHandle(database.db).prepare('DELETE FROM pages WHERE id=?').run(media);
  expect((await studio()).state.pages.map((current) => current.pageId)).toEqual([lab]);
});

it('refuses a schedule that names a missing picture or would be hard to read', async () => {
  const { add, save, studio, page } = await library();
  const missing = await save({
    type: 'set-wallpaper-plan',
    pageId: null,
    plan: planOf('0'.repeat(32)),
  });
  expect(missing.statusCode).toBe(422);
  expect(missing.json<{ code: string }>().code).toBe('appearance-asset-missing');

  const unknownPage = await save({
    type: 'set-wallpaper-plan',
    pageId: 999,
    plan: planOf('0'.repeat(32)),
  });
  expect(unknownPage.json<{ code: string }>().code).toBe('page-missing');

  const bright = await add('#ffffff', 'Glare');
  const pageId = page('Media');
  const unreadable = await save({
    type: 'set-wallpaper-plan',
    pageId,
    plan: planOf(bright, {
      rules: [{ when: { type: 'always' }, wallpapers: [{ ...choice(bright), dim: 0 }] }],
    }),
  });
  expect(unreadable.statusCode).toBe(422);
  expect(unreadable.json<{ issues: unknown[] }>().issues).toEqual([
    expect.objectContaining({ pageId, schedule: true }),
  ]);
  const saved: AppearanceStudio = await studio();
  expect(saved.state.pages).toEqual([]);
  expect(saved.state.own).toEqual(DEFAULT_THEME_SETTINGS);
});

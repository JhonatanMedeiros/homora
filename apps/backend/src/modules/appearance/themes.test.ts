import { readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { getSqliteHandle } from '@homora/db';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_THEME_SETTINGS,
  type AppearanceOperation,
  type ThemeFile,
  type ThemeImport,
  type ThemeSettings,
} from '@homora/shared';
import { setup, withWallpaper } from './studio.test-support.js';

const COOL: ThemeSettings = { ...DEFAULT_THEME_SETTINGS, surface: 'cool' };
const id = (digit: number) => String(digit).repeat(32);
const create = (theme: string, name: string, settings = COOL, css?: string) =>
  ({ type: 'create-theme', id: theme, name, settings, css }) as const;

async function catalog() {
  const server = await setup();
  const { app, headers, studio } = server;
  const apply = async (...operations: AppearanceOperation[]) =>
    app.inject({
      method: 'POST',
      url: '/api/appearance/changes',
      headers,
      payload: { revision: (await studio()).revision, operations },
    });
  const get = (url: string) => app.inject({ method: 'GET', url, headers });
  const look = async () => (await get('/api/appearance')).json();
  const download = async (query: string) =>
    (await get(`/api/appearance/theme-file?name=Mine&${query}`)).json<ThemeFile>();
  const inspect = (payload: unknown) =>
    app.inject({
      method: 'POST',
      url: '/api/appearance/themes/inspect',
      headers: { ...headers, 'content-type': 'application/json' },
      payload: typeof payload === 'string' ? payload : JSON.stringify(payload),
    });
  const reviewed = async (payload: unknown) => (await inspect(payload)).json<ThemeImport>();
  return { ...server, apply, get, look, download, inspect, reviewed };
}

describe('the theme catalog', () => {
  it('requires a session for theme files', async () => {
    const { app } = await catalog();
    await Promise.all(
      (
        [
          ['GET', '/api/appearance/theme-file?theme=own&name=x'],
          ['POST', '/api/appearance/themes/inspect'],
          ['GET', `/api/appearance/themes/${id(1)}/css`],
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

  it('creates, applies, duplicates, renames and deletes themes', async () => {
    const { apply, look, studio } = await catalog();
    expect((await apply(create(id(1), 'Desk'))).statusCode).toBe(200);
    expect(await look()).toEqual({ appearance: DEFAULT_APPEARANCE });

    await apply({ type: 'set-active', themeId: id(1) });
    expect(await look()).toEqual({
      appearance: { ...DEFAULT_APPEARANCE, surface: 'cool' },
      personalization: { activeTheme: { id: id(1), name: 'Desk' } },
    });

    await apply(
      { type: 'create-theme', id: id(2), name: 'Copy', settings: COOL, cssFrom: id(1) },
      { type: 'update-theme', id: id(1), name: 'Office', settings: COOL },
    );
    expect((await studio()).state.themes.map((theme) => theme.name)).toEqual(['Office', 'Copy']);

    await apply({ type: 'delete-theme', id: id(1), replacement: id(2) });
    const view = await studio();
    expect(view.state.activeThemeId).toBe(id(2));
    expect(view.state.themes.map((theme) => theme.name)).toEqual(['Copy']);
  });

  it('refuses a taken name, a missing theme and writes nothing of that save', async () => {
    const { apply, studio } = await catalog();
    await apply(create(id(1), 'Desk'));
    const taken = await apply({ type: 'set-active', themeId: id(1) }, create(id(2), ' desk '));
    expect([taken.statusCode, taken.json().code]).toEqual([409, 'theme-name']);
    const missing = await apply({ type: 'set-active', themeId: id(9) });
    expect([missing.statusCode, missing.json().code]).toEqual([404, 'theme-missing']);
    expect((await studio()).state).toMatchObject({ activeThemeId: null, themes: [{ id: id(1) }] });
  });

  it('keeps the catalog unchanged when writing it fails halfway', async () => {
    const { apply, studio, database } = await catalog();
    getSqliteHandle(database.db).exec(
      "CREATE TRIGGER themes_fail BEFORE INSERT ON themes WHEN new.name = 'Second' BEGIN SELECT RAISE(ABORT, 'no'); END",
    );
    const response = await apply(create(id(1), 'First'), create(id(2), 'Second'), {
      type: 'set-active',
      themeId: id(1),
    });
    expect(response.statusCode).toBe(500);
    expect(await studio()).toMatchObject({
      revision: 0,
      state: { activeThemeId: null, themes: [] },
    });
  });

  it('leaves the theme in use when the Settings editor writes its own look', async () => {
    const { app, headers, apply, look, studio } = await catalog();
    await apply(create(id(1), 'Desk'), { type: 'set-active', themeId: id(1) });
    const saved = await app.inject({
      method: 'PUT',
      url: '/api/appearance',
      headers,
      payload: { ...DEFAULT_APPEARANCE, surface: 'cool', radius: 'round' },
    });
    expect(saved.json()).not.toHaveProperty('personalization');
    expect(await look()).toMatchObject({ appearance: { radius: 'round' } });
    expect((await studio()).state).toMatchObject({ activeThemeId: null, themes: [{ id: id(1) }] });
  });

  it('gives a theme its own copy of the background of an earlier release', async () => {
    const { apply, legacyUpload, studio, served, assetsPath, look } = await catalog();
    await legacyUpload('#556677');
    const own = (await studio()).state.own;
    await apply(create(id(1), 'Keep', own), { type: 'set-active', themeId: id(1) });
    await legacyUpload('#665544');
    const asset = own.wallpaper!.asset;
    expect(await served(asset)).toBe(200);
    expect(await readdir(assetsPath)).toEqual([`${asset}.webp`]);

    await apply({ type: 'set-active', themeId: id(1) });
    expect(await look()).toMatchObject({ appearance: { image: { name: `${asset}.webp` } } });
  });
});

describe('theme files', () => {
  it('round trips a theme with its picture and stylesheet, without applying anything', async () => {
    const first = await catalog();
    const asset = await first.stagedId('#556677');
    await first.apply(create(id(1), 'Night', withWallpaper(asset), 'a { color: red }'));
    const file = await first.download(`theme=${id(1)}&wallpaper=on&css=on`);
    expect(file).toMatchObject({ format: 'homora-theme', version: 1, name: 'Night' });
    expect(file.wallpapers).toHaveLength(1);
    expect(JSON.stringify(file)).not.toContain(asset);

    const second = await catalog();
    const read = await second.reviewed(file);
    expect(read).toMatchObject({
      name: 'Night',
      css: 'a { color: red }',
      cssProblem: null,
      missingWallpaper: false,
      nameTaken: false,
      assets: [{ width: 64, height: 48 }],
    });
    expect((await second.studio()).state.themes).toEqual([]);
    expect(await second.look()).toEqual({ appearance: DEFAULT_APPEARANCE });

    await second.apply({
      type: 'create-theme',
      id: id(2),
      name: read.name,
      settings: read.settings,
      css: read.css!,
    });
    expect((await second.get(`/api/appearance/themes/${id(2)}/css`)).json()).toEqual({
      css: 'a { color: red }',
    });
    // Importing the stylesheet stored it with the theme; it is not in use.
    expect((await second.get('/api/appearance/custom-css')).json()).toMatchObject({
      css: '',
      enabled: false,
    });
    expect((await second.reviewed(file)).nameTaken).toBe(true);
  });

  it('leaves the picture and the stylesheet out unless asked, and says the picture is missing', async () => {
    const first = await catalog();
    const asset = await first.stagedId('#556677');
    await first.apply(create(id(1), 'Night', withWallpaper(asset), 'a { color: red }'));
    const bare = await first.download(`theme=${id(1)}`);
    expect(bare).not.toHaveProperty('wallpapers');
    expect(bare).not.toHaveProperty('css');
    expect(bare.settings.wallpaper).toBeNull();
    const official = await first.download('theme=official:harbor');
    expect(official.name).toBe('Mine');

    const withoutData: ThemeFile = {
      ...(await first.download(`theme=${id(1)}&wallpaper=on`)),
      wallpapers: undefined,
    };
    const second = await catalog();
    expect(await second.reviewed(withoutData)).toMatchObject({
      missingWallpaper: true,
      settings: { wallpaper: null },
    });
  });

  it('refuses malformed, newer, oversized and picture-less files', async () => {
    const { inspect, download } = await catalog();
    const good = await download('theme=own');
    const cases: [unknown, number, string][] = [
      ['{nope', 400, 'theme-file-invalid'],
      [{ ...good, extra: true }, 400, 'theme-file-invalid'],
      [{ ...good, version: 2 }, 400, 'theme-file-version'],
      [{ ...good, padding: 'x'.repeat(5 * 1024 * 1024) }, 413, 'theme-file-too-large'],
      [
        {
          ...good,
          settings: {
            ...good.settings,
            wallpaper: { sha256: 'a'.repeat(64), position: 'fill', dim: 80 },
          },
          wallpapers: [{ sha256: 'a'.repeat(64), data: 'bm90IGEgcGljdHVyZQ==' }],
        },
        415,
        'image-unsupported',
      ],
    ];
    await Promise.all(
      cases.map(async ([payload, status, code]) => {
        const response = await inspect(payload);
        expect([response.statusCode, response.json().code]).toEqual([status, code]);
      }),
    );
  });

  it('drops a restricted stylesheet, says why and refuses to store it', async () => {
    const { download, reviewed, apply } = await catalog();
    const css = "@import url('https://example.test/x.css');";
    const read = await reviewed({ ...(await download('theme=own')), css });
    // The text is not even handed back: only why it was refused.
    expect([read.css, read.cssProblem]).toEqual([null, 'import']);
    const stored = await apply(create(id(1), 'Bad', COOL, css));
    expect(stored.statusCode).toBe(400);
  });

  it('keeps the current stylesheet on export only when the theme has none of its own', async () => {
    const { app, headers, download } = await catalog();
    await app.inject({
      method: 'PUT',
      url: '/api/appearance/custom-css',
      headers,
      payload: { css: 'b { color: blue }' },
    });
    expect((await download('theme=own&css=on')).css).toBe('b { color: blue }');
  });
});

const page = (pageId: number, themeId: string | null, overrides = {}) =>
  ({ type: 'set-page', pageId, themeId, overrides }) as const;

async function withPages() {
  const server = await catalog();
  getSqliteHandle(server.database.db).exec(
    "INSERT INTO pages(id,name,position) VALUES(2,'Media',1),(3,'Lab',2)",
  );
  return server;
}

describe('page appearance', () => {
  it('serves the looks of the pages that differ and forgets them with their page', async () => {
    const { app, headers, apply, look, studio } = await withPages();
    await apply(
      create(id(1), 'Desk'),
      page(2, id(1)),
      page(3, null, { accent: { accent: 'sky', customAccent: null } }),
    );
    expect(await look()).toMatchObject({
      appearance: { accent: 'ember' },
      personalization: { pages: { 2: { surface: 'cool' }, 3: { accent: 'sky' } } },
    });
    await app.inject({ method: 'DELETE', url: '/api/pages/2?moveTo=3', headers });
    expect((await studio()).state.pages.map((item) => item.pageId)).toEqual([3]);
  });

  it('keeps pages through a reset and refuses a page that does not exist', async () => {
    const { app, headers, apply, studio } = await withPages();
    await apply(page(2, 'official:harbor'));
    await app.inject({ method: 'DELETE', url: '/api/appearance', headers });
    expect((await studio()).state.pages).toEqual([
      { pageId: 2, themeId: 'official:harbor', overrides: {} },
    ]);
    const missing = await apply(page(99, null, { blur: true }));
    expect([missing.statusCode, missing.json().code]).toEqual([404, 'page-missing']);
  });

  it('refuses a change of the default that would leave a page unreadable', async () => {
    const { apply } = await withPages();
    const base = 'official:meadow';
    await apply(page(2, null, { accent: { accent: 'custom', customAccent: '#0066bb' } }));
    const refused = await apply({ type: 'set-active', themeId: base });
    expect(refused.statusCode).toBe(422);
    expect(refused.json().issues).toMatchObject([{ pageId: 2 }]);
  });
});

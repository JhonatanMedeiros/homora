// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  DEFAULT_THEME_SETTINGS,
  applyOperations,
  type AppearanceChanges,
  type AppearanceStudio,
  type ThemeImport,
} from '@homora/shared';
import { setLocale } from '@/i18n';
import { chooseSelectOption } from '@/test-select';
import { resetAppearanceStore } from '../appearance/use-appearance';
import { resetCustomCssStore } from '../custom-css/use-custom-css';
import { ThemeStudio } from '../studio/theme-studio';

const DESK = '1'.repeat(32);
const CSS = 'a { color: red }';
let stored: AppearanceStudio;
let saves: AppearanceChanges[];
let cssWrites: unknown[];
const imported: ThemeImport = {
  name: 'Desk',
  settings: { ...DEFAULT_THEME_SETTINGS, surface: 'warm' },
  assets: [],
  css: CSS,
  cssProblem: null,
  missingWallpaper: true,
  nameTaken: true,
};

function saved(body: AppearanceChanges) {
  const next = applyOperations(stored.state, body.operations);
  if (typeof next === 'string') throw new TypeError(next);
  saves.push(body);
  stored = { ...stored, revision: stored.revision + 1, state: next };
}

const customCss = (css: string, enabled: boolean) => ({ css, enabled, bytes: 0, version: 'v1' });

function answer(url: string, init?: RequestInit) {
  if (url === '/api/appearance/changes') saved(JSON.parse(String(init?.body)));
  if (url === '/api/appearance/themes/inspect') return imported;
  if (url === `/api/appearance/themes/${DESK}/css`) return { css: CSS };
  if (url === '/api/appearance/custom-css') {
    if (init?.method !== 'PUT') return customCss('b {}', false);
    cssWrites.push(JSON.parse(String(init.body)));
    return customCss(CSS, false);
  }
  return stored;
}

beforeEach(() => {
  setLocale('en');
  resetAppearanceStore();
  resetCustomCssStore();
  localStorage.clear();
  saves = [];
  cssWrites = [];
  stored = {
    revision: 1,
    state: {
      own: DEFAULT_THEME_SETTINGS,
      activeThemeId: null,
      themes: [{ id: DESK, name: 'Desk', settings: DEFAULT_THEME_SETTINGS }],
      pages: [],
      plan: null,
      library: [],
    },
    assets: [],
    themesWithCss: [DESK],
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: string, init?: RequestInit) => new Response(JSON.stringify(answer(url, init))),
    ),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('style');
});

const button = (name: string) => screen.getByRole('button', { name });
const card = (name: string) =>
  within(screen.getByRole('heading', { level: 3, name }).closest('li')!);

async function open() {
  render(<ThemeStudio renderPage={() => <p>My page</p>} onClose={vi.fn<() => void>()} />);
  fireEvent.click(await screen.findByRole('radio', { name: 'Themes' }));
}

async function menu(theme: string, item: string) {
  fireEvent.keyDown(button(`More actions for ${theme}`), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
}

it('searches, keeps favorites in this browser and applies a theme', async () => {
  await open();
  fireEvent.click(button('Favorite Harbor'));
  fireEvent.click(button('Favorites only'));
  expect(screen.getAllByRole('heading', { level: 3 }).map((item) => item.textContent)).toEqual([
    'Harbor',
  ]);
  expect(localStorage.getItem('homora-theme-favorites')).toBe('["official:harbor"]');

  fireEvent.click(button('Favorites only'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search themes' }), {
    target: { value: 'mead' },
  });
  fireEvent.click(button('Apply Meadow'));
  await waitFor(() => expect(card('Meadow').getByText('In use')).toBeTruthy());
  expect(saves.at(-1)?.operations).toEqual([{ type: 'set-active', themeId: 'official:meadow' }]);
  expect(document.documentElement.style.getPropertyValue('--ap-background-light')).not.toBe(
    'initial',
  );
});

it('saves an official theme only as a copy of your own', async () => {
  await open();
  fireEvent.click(button('Apply Harbor'));
  await waitFor(() => expect(card('Harbor').getByText('In use')).toBeTruthy());
  fireEvent.click(screen.getByRole('radio', { name: 'Editor' }));
  expect(screen.getByText(/Official themes do not change/)).toBeTruthy();
  fireEvent.click(button('Save as new theme'));
  fireEvent.click(button('Create theme'));
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'What you are editing' }).textContent).toContain(
      'Look: Harbor copy',
    ),
  );
  expect(saves.at(-1)?.operations.map((operation) => operation.type)).toEqual([
    'create-theme',
    'set-active',
  ]);
});

it('asks what replaces a theme that is in use before deleting it', async () => {
  await open();
  fireEvent.click(button('Apply Desk'));
  await waitFor(() => expect(card('Desk').getByText('In use')).toBeTruthy());
  await menu('Desk', 'Delete');
  await chooseSelectOption('Replace with', 'Meadow');
  fireEvent.click(button('Delete theme'));
  await waitFor(() => expect(card('Meadow').getByText('In use')).toBeTruthy());
  expect(saves.at(-1)?.operations).toEqual([
    { type: 'delete-theme', id: DESK, replacement: 'official:meadow' },
  ]);
});

it('adds an imported theme as a separate copy without applying it or its CSS', async () => {
  await open();
  fireEvent.click(button('Import theme'));
  const file = new File(['{}'], 'desk.json', { type: 'application/json' });
  fireEvent.change(document.querySelector('#theme-file')!, { target: { files: [file] } });
  const dialog = within(await screen.findByRole('dialog', { name: 'Import theme' }));
  await waitFor(() => expect(dialog.getByText(/did not come in the file/)).toBeTruthy());
  expect(dialog.getByLabelText<HTMLInputElement>('Theme name').value).toBe('Desk copy');
  fireEvent.click(dialog.getByRole('button', { name: 'Add to catalog' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Desk copy' })).toBeTruthy());
  expect(saves.map((change) => change.operations[0]?.type)).toEqual(['create-theme']);
  expect(saves[0]?.operations[0]).toMatchObject({ css: CSS, name: 'Desk copy' });
  expect(cssWrites).toEqual([]);
});

it('runs a theme’s CSS only after it was read and accepted', async () => {
  await open();
  await menu('Desk', 'Review CSS');
  const activate = await screen.findByRole('button', { name: 'Activate this CSS' });
  expect(activate.hasAttribute('disabled')).toBe(true);
  expect(cssWrites).toEqual([]);
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'I have read this CSS and want to run it' }),
  );
  fireEvent.click(activate);
  await waitFor(() => expect(cssWrites).toEqual([{ css: CSS, enabled: true }]));
});

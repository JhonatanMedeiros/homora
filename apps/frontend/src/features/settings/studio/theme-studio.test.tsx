// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  DEFAULT_THEME_SETTINGS,
  applyOperations,
  type AppearanceChanges,
  type AppearanceStudio,
} from '@homora/shared';
import { setLocale } from '@/i18n';
import { chooseSelectOption } from '@/test-select';
import { resetAppearanceStore } from '../appearance/use-appearance';
import { ThemeStudio } from './theme-studio';

let stored: AppearanceStudio;
let saves: AppearanceChanges[];

function applied({ operations }: AppearanceChanges) {
  const next = applyOperations(stored.state, operations);
  if (typeof next === 'string') throw new TypeError(next);
  return next;
}

/** A server that keeps a revision and refuses changes made on an older one. */
function mockServer() {
  stored = {
    revision: 1,
    state: {
      own: DEFAULT_THEME_SETTINGS,
      activeThemeId: null,
      themes: [],
      pages: [],
      plan: null,
      library: [],
    },
    assets: [],
    themesWithCss: [],
  };
  saves = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/pages')
        return new Response(
          JSON.stringify([{ id: 2, name: 'Media', position: 0, groups: 0, widgets: 0 }]),
        );
      if (url === '/api/appearance/changes') {
        const body = JSON.parse(String(init?.body)) as AppearanceChanges;
        if (body.revision !== stored.revision)
          return new Response(JSON.stringify({ code: 'appearance-stale' }), { status: 409 });
        saves.push(body);
        stored = {
          ...stored,
          revision: stored.revision + 1,
          state: applied(body),
        };
      }
      return new Response(JSON.stringify(stored));
    }),
  );
}

beforeEach(() => {
  setLocale('en');
  resetAppearanceStore();
  mockServer();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('style');
});

const onClose = vi.fn<() => void>();
async function open() {
  onClose.mockClear();
  render(<ThemeStudio renderPage={() => <p>My page</p>} onClose={onClose} />);
  await screen.findByRole('button', { name: 'Undo' });
}
const button = (name: string) => screen.getByRole('button', { name });
const preview = () => screen.getByTestId('studio-preview');
const chooseCool = () => chooseSelectOption('Surface tone', 'Cool');

it('previews a change without touching the page, and can undo and redo it', async () => {
  await open();
  expect(button('Save for every device').hasAttribute('disabled')).toBe(true);
  await chooseCool();
  expect(preview().style.getPropertyValue('--ap-background-light')).toBe('#f7f9fc');
  expect(document.documentElement.style.getPropertyValue('--ap-background-light')).toBe('');

  fireEvent.click(button('Undo'));
  expect(preview().style.getPropertyValue('--ap-background-light')).toBe('initial');
  fireEvent.click(button('Redo'));
  expect(preview().style.getPropertyValue('--ap-background-light')).toBe('#f7f9fc');

  fireEvent.click(screen.getByRole('radio', { name: 'Saved' }));
  expect(preview().style.getPropertyValue('--ap-background-light')).toBe('initial');
  expect(saves).toEqual([]);
});

it('saves only when asked and then paints the page', async () => {
  await open();
  await chooseCool();
  fireEvent.click(button('Save for every device'));
  await screen.findByText('Saved. This look is used on every device.');
  expect(saves).toEqual([
    {
      revision: 1,
      operations: [{ type: 'set-own', settings: { ...DEFAULT_THEME_SETTINGS, surface: 'cool' } }],
    },
  ]);
  expect(document.documentElement.style.getPropertyValue('--ap-background-light')).toBe('#f7f9fc');
});

it('asks before leaving a draft and keeps it when the person stays', async () => {
  await open();
  await chooseCool();
  fireEvent.click(button('Close'));
  fireEvent.click(button('Keep editing'));
  expect(onClose).not.toHaveBeenCalled();
  expect(button('Save for every device').hasAttribute('disabled')).toBe(false);
  fireEvent.click(button('Close'));
  fireEvent.click(button('Discard changes'));
  expect(onClose).toHaveBeenCalledOnce();
  expect(saves).toEqual([]);
});

it('keeps the draft when someone else saved first, and saves it when told to', async () => {
  await open();
  await chooseCool();
  stored = { ...stored, revision: 9 };
  fireEvent.click(button('Save for every device'));
  await screen.findByText('Changed somewhere else');
  fireEvent.click(button('Keep my draft'));
  await waitFor(() => expect(screen.queryByText('Changed somewhere else')).toBeNull());
  fireEvent.click(button('Save for every device'));
  await waitFor(() => expect(saves).toHaveLength(1));
  expect(saves[0]!.revision).toBe(9);
});

it('blocks an unreadable draft and offers a readable one', async () => {
  await open();
  const accent = screen.getByRole('radiogroup', { name: 'Accent color' });
  fireEvent.click(within(accent).getByRole('radio', { name: 'Custom' }));
  fireEvent.change(screen.getByLabelText('Custom color (hex)'), { target: { value: '#ffee00' } });
  expect(screen.getByText('Contrast too low')).toBeTruthy();
  expect(button('Save for every device').hasAttribute('disabled')).toBe(true);
  fireEvent.click(button('Apply a readable adjustment'));
  expect(screen.queryByText('Contrast too low')).toBeNull();
  expect(button('Save for every device').hasAttribute('disabled')).toBe(false);
});

it('keeps for a page only what was changed on it, and lets each field follow again', async () => {
  await open();
  await chooseSelectOption('What you are editing', 'Page: Media');
  expect(screen.getAllByText('From the installation default')).toHaveLength(10);
  await chooseCool();
  expect(screen.getByText('Changed on this page')).toBeTruthy();
  fireEvent.click(button('Use the inherited Surface tone'));
  expect(screen.queryByText('Changed on this page')).toBeNull();
  await chooseCool();
  fireEvent.click(button('Save this page'));
  await waitFor(() => expect(screen.getByText('Saved. Only this page changed.')).toBeTruthy());
  expect(saves.at(-1)?.operations).toEqual([
    { type: 'set-page', pageId: 2, themeId: null, overrides: { surface: 'cool' } },
  ]);
  // The installation is as it was; only the page's screens paint it.
  expect(document.documentElement.style.getPropertyValue('--ap-background-light')).toBe('');

  fireEvent.click(button('Follow the installation again'));
  fireEvent.click(button('Save this page'));
  await waitFor(() => expect(saves).toHaveLength(2));
  expect(stored.state.pages).toEqual([]);
});

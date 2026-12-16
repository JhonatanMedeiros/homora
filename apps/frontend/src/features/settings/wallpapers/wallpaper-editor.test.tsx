// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  DEFAULT_THEME_SETTINGS,
  applyOperations,
  type AppearanceChanges,
  type AppearanceStudio,
} from '@homora/shared';
import { setLocale } from '@/i18n';
import { chooseSelectOption } from '@/test-select';
import { resetAppearanceStore } from '../appearance/use-appearance';
import { WallpaperDialog } from './wallpaper-dialog';

const [first, second] = ['a'.repeat(32), 'b'.repeat(32)];
const facts = (id: string) => ({
  id,
  average: '#556677',
  width: 64,
  height: 48,
  bytes: 100,
  originalBytes: 100,
});

let stored: AppearanceStudio;
let saves: AppearanceChanges[];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function mockServer() {
  stored = {
    revision: 3,
    state: {
      own: DEFAULT_THEME_SETTINGS,
      activeThemeId: null,
      themes: [],
      pages: [],
      plan: null,
      library: [
        { id: first, label: 'Dawn' },
        { id: second, label: 'Dusk' },
      ],
    },
    assets: [facts(first), facts(second)],
    themesWithCss: [],
  };
  saves = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url, init) => {
      if (url === '/api/pages')
        return json([{ id: 2, name: 'Media', position: 0, groups: 0, widgets: 0 }]);
      if (url === '/api/page-widgets') return json([]);
      if (url === '/api/appearance') return json({ appearance: {} });
      if (url === '/api/appearance/changes') {
        const body = JSON.parse(String(init?.body)) as AppearanceChanges;
        saves.push(body);
        const state = applyOperations(stored.state, body.operations);
        if (typeof state === 'string') return json({ code: state }, 409);
        stored = { ...stored, revision: stored.revision + 1, state };
      }
      return json(stored);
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
});

const onClose = vi.fn<() => void>();
async function open() {
  onClose.mockClear();
  render(<WallpaperDialog onClose={onClose} />);
  await screen.findByRole('list', { name: 'Library' });
}
const button = (name: string) => screen.getByRole('button', { name });
const save = () => button('Save wallpapers');
const disabled = (element: HTMLElement) => element.hasAttribute('disabled');

it('renames and reorders the library and saves only when asked', async () => {
  await open();
  expect(disabled(save())).toBe(true);
  fireEvent.click(button('Move Dusk up'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Name of picture 1' }), {
    target: { value: 'Evening' },
  });
  expect(saves).toEqual([]);
  fireEvent.click(save());
  await vi.waitFor(() => expect(disabled(save())).toBe(true));
  expect(saves).toEqual([
    {
      revision: 3,
      operations: [
        {
          type: 'set-library',
          entries: [
            { id: second, label: 'Evening' },
            { id: first, label: 'Dawn' },
          ],
        },
      ],
    },
  ]);
});

it('builds a schedule with ordered rules and protects the pictures it uses', async () => {
  await open();
  fireEvent.click(button('Add a schedule'));
  expect(screen.getByRole('status').textContent).toContain('Next expected change');
  expect(disabled(button('Delete Dawn'))).toBe(true);
  expect(disabled(button('Delete Dusk'))).toBe(false);

  fireEvent.click(button('Add rule'));
  await chooseSelectOption('Condition of rule 2', 'Always');
  fireEvent.click(button('Move rule 2 up'));
  const rules = within(screen.getByRole('list', { name: 'Rules' }));
  const [winner] = rules.getAllByRole('listitem', { name: /^rule/ });
  expect(within(winner!).getByRole('combobox', { name: 'Condition of rule 1' }).textContent).toBe(
    'Always',
  );
  expect(screen.getByRole('status').textContent).toContain('rule 1 (Always)');

  fireEvent.click(save());
  await vi.waitFor(() => expect(saves).toHaveLength(1));
  expect(saves[0]!.operations).toMatchObject([
    {
      type: 'set-wallpaper-plan',
      pageId: null,
      plan: {
        rules: [{ when: { type: 'always' } }, { when: { type: 'daylight', phase: 'night' } }],
        timeZone: 'browser',
      },
    },
  ]);
});

it('keeps a page schedule apart and refuses a window that would flash', async () => {
  await open();
  await chooseSelectOption('Schedule for', 'Page: Media');
  fireEvent.click(button('Add a schedule'));
  await chooseSelectOption('Condition of rule 1', 'Time of day');
  fireEvent.change(screen.getByLabelText('End of rule 1'), { target: { value: '18:01' } });
  expect(screen.getByRole('alert').textContent).toContain('at least 5 minutes');
  expect(disabled(save())).toBe(true);
  fireEvent.change(screen.getByLabelText('End of rule 1'), { target: { value: '07:00' } });
  fireEvent.click(save());
  await vi.waitFor(() => expect(saves).toHaveLength(1));
  expect(saves[0]!.operations).toMatchObject([{ type: 'set-wallpaper-plan', pageId: 2 }]);
});

it('says which scheduled picture would make text unreadable', async () => {
  stored.assets = [{ ...facts(first), average: '#000000' }, facts(second)];
  await open();
  fireEvent.click(button('Add a schedule'));
  expect(screen.getByRole('alert').textContent).toContain('picture 1 of rule 1');
  await chooseSelectOption('Picture, picture 1 of rule 1', 'Dusk');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('asks before throwing changes away', async () => {
  await open();
  fireEvent.click(button('Move Dusk up'));
  fireEvent.click(button('Cancel'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(button('Discard changes'));
  expect(onClose).toHaveBeenCalledOnce();
});

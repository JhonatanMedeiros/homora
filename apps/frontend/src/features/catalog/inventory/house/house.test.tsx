// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { House, HouseContext, HouseFloor, HouseRoom } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { unsavedWork } from '@/lib/unsaved-work';
import { setLocale } from '@/i18n';
import { chooseSelectOption } from '@/test-select';
import { discardHouseDraft } from './house-draft';
import { HouseView } from './house-view';

const room = (id: string, name: string, more: Partial<HouseRoom> = {}): HouseRoom => ({
  id,
  name,
  locationUid: null,
  x: 0,
  y: 0,
  width: 4,
  height: 3,
  ...more,
});
const ground: HouseFloor = {
  uid: 'floor-ground',
  name: 'Ground floor',
  rooms: [
    room('study', 'Study', { locationUid: 'place-study' }),
    room('garage', 'Garage', { x: 4 }),
  ],
  walls: [],
  accessPoints: [{ assetUid: 'ap', x: 2, y: 1.5 }],
};
const equipment = (unavailable: HouseContext['equipment'][number]['unavailable'] = null) => [
  { uid: 'ap', name: 'Hall AP', icon: '', deviceType: 'access-point' as const, unavailable },
  { uid: 'spare', name: 'Spare AP', icon: '', deviceType: null, unavailable: null },
];
const places = {
  locations: [
    {
      uid: 'place-study',
      name: 'Study',
      parentUid: null,
      path: ['Study'],
      version: 1,
      note: '',
      assetCount: 0,
      rackCount: 0,
    },
  ],
};

type Served = {
  house?: House;
  context?: Partial<HouseContext>;
  put?: () => { status: number; body: unknown };
};

const answer = (body: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

function serve({ house = { version: 1, floors: [ground] }, context, put }: Served = {}) {
  const sent: { version: number; floors: HouseFloor[] }[] = [];
  let held = house;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options?: { method?: string; body?: string }) => {
      if (options?.method === 'PUT') {
        const body = JSON.parse(options.body!) as (typeof sent)[number];
        sent.push(body);
        if (put) {
          const refused = put();
          held = { ...held, version: held.version + 1 };
          return answer(refused.body, refused.status);
        }
        held = { version: body.version + 1, floors: body.floors };
        return answer(held);
      }
      if (url.includes('/house/context'))
        return answer({ equipment: equipment(), measured: [], ...context });
      if (url.includes('/house')) return answer(held);
      return answer(places);
    }),
  );
  return sent;
}

const show = () =>
  render(
    <MemoryRouter>
      <HouseView />
    </MemoryRouter>,
  );
const edit = async () => fireEvent.click(await screen.findByRole('radio', { name: 'Edit plan' }));
const roomButton = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) });
const save = () => screen.getByRole('button', { name: 'Save' });
const floors = () => screen.getByRole('group', { name: 'Floors' });
const wall = () => screen.getByRole('button', { name: /^Wall between/ });
const menuOn = (element: Element) => fireEvent.contextMenu(element);
const choose = (name: string, role = 'menuitem') =>
  fireEvent.click(screen.getByRole(role, { name }));
/** Without layout a pixel is a metre. */
function drag(element: Element, pointerType: string, dx: number) {
  const pointer = { pointerId: 1, pointerType, button: 0, buttons: 1, clientY: 0 };
  fireEvent.pointerDown(element, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(element, { ...pointer, clientX: dx });
  fireEvent.pointerUp(element, { ...pointer, clientX: dx, buttons: 0 });
}

beforeEach(() => setLocale('en'));
afterEach(() => {
  cleanup();
  queryClient.clear();
  discardHouseDraft();
  vi.unstubAllGlobals();
});

/** Whether closing the tab now would ask first. */
const leaving = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe('the signal view', () => {
  it('says it is an estimate, floor by floor, with the rooms in a table', async () => {
    serve();
    show();
    const table = await screen.findByRole('table', { name: 'Estimate by room' });
    const study = within(table).getByRole('row', { name: /Study/ });
    expect(study.textContent).toMatch(/-\d+ dBm.*Good/);
    expect(within(table).queryByText('Measured by a device there')).toBeNull();
    expect(screen.getByText(/An estimate from distance and walls/).textContent).toContain(
      'Signal from another floor is not counted.',
    );
    fireEvent.click(screen.getByRole('radio', { name: '2.4 GHz' }));
    expect(screen.getByRole('radio', { name: '2.4 GHz' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('shows a measured reading beside the estimate of its room', async () => {
    serve({
      context: {
        measured: [
          {
            locationUid: 'place-study',
            deviceUid: 'phone',
            name: 'Synthetic phone',
            signalDbm: -71,
            band: '5',
            observedAt: Date.UTC(2026, 0, 1, 12),
          },
        ],
      },
    });
    show();
    const table = await screen.findByRole('table', { name: 'Estimate by room' });
    // A column on a wide screen and a row of its own on a phone; only the style sheet picks one.
    expect(within(table).getAllByText('Measured by a device there')).toHaveLength(2);
    expect(within(table).getByRole('row', { name: /^Study/ }).textContent).toContain(
      'Synthetic phone: -71 dBm (5 GHz',
    );
    expect(within(table).getByRole('row', { name: /Garage/ }).textContent).not.toContain('phone');
  });

  it('does not count an access point that is not answering, and says so', async () => {
    serve({ context: { equipment: equipment('offline') } });
    show();
    expect(await screen.findByText('Not counted: Hall AP (not answering).')).toBeTruthy();
    expect(screen.getByText(/No access point on this floor counts now/)).toBeTruthy();
    expect(screen.getAllByText('No estimate').length).toBeGreaterThan(0);
    expect(screen.queryByRole('list', { name: 'Legend' })).toBeNull();
  });

  it('follows a change that did not move the version, as a renamed location', async () => {
    const house: House = { version: 1, floors: [ground] };
    serve({ house });
    show();
    await screen.findByRole('table', { name: 'Estimate by room' });
    house.floors = [{ ...ground, rooms: [room('study', 'Library'), ground.rooms[1]!] }];
    await queryClient.invalidateQueries();
    expect(await screen.findByRole('row', { name: /^Library/ })).toBeTruthy();
  });

  it('asks for an access point where the floor has none', async () => {
    serve({ house: { version: 1, floors: [{ ...ground, accessPoints: [] }] } });
    show();
    expect(await screen.findByText(/Place an access point on this floor/)).toBeTruthy();
  });

  it('says when the plan cannot be read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })),
    );
    show();
    expect(
      await screen.findByText('Could not load the house plan.', {}, { timeout: 5000 }),
    ).toBeTruthy();
  });
});

describe('editing the plan', () => {
  it('starts from nothing, with a room, and offers to create a location where there is none', async () => {
    const sent = serve({ house: { version: 0, floors: [] } });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add the first room' }));
    expect(roomButton('Room 1')).toBeTruthy();
    fireEvent.click(save());
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      version: 0,
      floors: [{ name: 'Ground floor', rooms: [{ name: 'Room 1', width: 3, x: 0 }] }],
    });
  });

  it('moves and resizes with the keyboard, and keeps rooms on top of each other from being saved', async () => {
    const sent = serve();
    show();
    await edit();
    expect(save().hasAttribute('disabled')).toBe(true);
    expect(unsavedWork()).toBeNull();

    fireEvent.keyDown(roomButton('Garage'), { key: 'ArrowLeft' });
    expect(
      screen.getByText(
        'Study and Garage on Ground floor are on top of each other. Separate them to save.',
      ),
    ).toBeTruthy();
    expect(save().hasAttribute('disabled')).toBe(true);
    expect(unsavedWork()?.warning()).toContain('unsaved changes');

    fireEvent.keyDown(roomButton('Garage'), { key: 'ArrowRight' });
    fireEvent.keyDown(roomButton('Garage'), { key: 'ArrowRight' });
    fireEvent.keyDown(roomButton('Garage'), { key: 'ArrowDown', shiftKey: true });
    expect(roomButton('Garage').getAttribute('aria-label')).toContain('4 by 3.5 m');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(roomButton('Garage').getAttribute('aria-label')).toContain('4 by 3 m');
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));

    fireEvent.click(save());
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.floors[0]!.rooms[1]).toMatchObject({ x: 4.5, height: 3.5 });
  });

  it('takes the measures typed, changes a wall and places a second access point from the panels', async () => {
    const sent = serve();
    show();
    await edit();
    fireEvent.click(within(screen.getByRole('list', { name: 'Rooms' })).getByText('Study'));
    const width = screen.getByRole('spinbutton', { name: 'Width (m)' });
    fireEvent.change(width, { target: { value: '3' } });
    fireEvent.blur(width);
    expect(roomButton('Study').getAttribute('aria-label')).toContain('3 by 3 m');
    fireEvent.change(width, { target: { value: '4' } });
    fireEvent.keyDown(width, { key: 'Enter' });

    expect(wall().getAttribute('aria-label')).toContain('Masonry');
    fireEvent.click(wall());
    expect(wall().getAttribute('aria-label')).toContain('Concrete');

    await chooseSelectOption('Equipment to place', 'Spare AP');
    fireEvent.click(screen.getByRole('button', { name: 'Place access point' }));
    fireEvent.click(save());
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.floors[0]!.walls).toEqual([{ a: 'study', b: 'garage', material: 'concrete' }]);
    expect(sent[0]!.floors[0]!.accessPoints).toEqual([
      { assetUid: 'ap', x: 2, y: 1.5 },
      { assetUid: 'spare', x: 2.5, y: 1.5 },
    ]);
  });

  it('offers on a room, a wall, an access point and an empty spot what can be done there', async () => {
    serve();
    show();
    await edit();
    menuOn(screen.getByRole('button', { name: /^Wall between/ }));
    choose('Open', 'menuitemradio');
    expect(
      screen.getByRole('button', { name: /^Wall between/ }).getAttribute('aria-label'),
    ).toContain('Open');

    menuOn(roomButton('Garage'));
    choose('Swap width and depth');
    expect(roomButton('Garage').getAttribute('aria-label')).toContain('3 by 4 m');

    menuOn(screen.getByRole('button', { name: /^Access point Hall AP/ }));
    expect(screen.getByRole('menuitem', { name: 'Open record' }).getAttribute('href')).toBe(
      '/inventory/assets/ap',
    );
    choose('Remove from the plan');
    expect(screen.queryByRole('button', { name: /^Access point/ })).toBeNull();

    menuOn(screen.getByRole('group', { name: 'Plan of Ground floor' }));
    choose('Add room here');
    expect(roomButton('Room 3')).toBeTruthy();

    menuOn(roomButton('Room 3'));
    choose('Remove room');
    expect(screen.queryByRole('button', { name: /^Room 3,/ })).toBeNull();
  });

  it('drags with the mouse, and on touch only what is already selected', async () => {
    serve();
    show();
    await edit();
    drag(roomButton('Garage'), 'touch', 10);
    expect(save().hasAttribute('disabled')).toBe(true);
    drag(roomButton('Garage'), 'mouse', 10);
    expect(save().hasAttribute('disabled')).toBe(false);
    // The click that ends a drag selects nothing; the next one does.
    fireEvent.click(roomButton('Garage'), { detail: 1 });
    expect(roomButton('Garage').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(roomButton('Garage'), { detail: 1 });
    drag(roomButton('Garage'), 'touch', 10);
    expect(
      screen.getByRole('spinbutton', { name: 'From the left (m)' }).getAttribute('value'),
    ).toBe('24');
  });

  it.each([
    ['a measure', 'spinbutton', 'Width (m)', '3'],
    ['a floor name', 'textbox', 'Floor name', 'Basement'],
  ])('keeps %s typed and not confirmed when the screen is left', async (_, role, label, typed) => {
    serve();
    const view = show();
    await edit();
    fireEvent.click(within(screen.getByRole('list', { name: 'Rooms' })).getByText('Study'));
    expect(leaving()).toBe(false);
    fireEvent.change(screen.getByRole(role, { name: label }), { target: { value: typed } });
    // Closing the tab leaves the field as it is, so nothing has taken the value yet.
    expect(leaving()).toBe(true);
    // Going back in the history removes the screen without the field losing the focus first.
    view.unmount();
    expect(unsavedWork()?.warning()).toContain('unsaved changes');
  });

  it('asks nothing when what is in a field is what the plan already says', async () => {
    serve();
    const view = show();
    await edit();
    fireEvent.click(within(screen.getByRole('list', { name: 'Rooms' })).getByText('Study'));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Width (m)' }), {
      target: { value: '4.0' },
    });
    view.unmount();
    expect(unsavedWork()).toBeNull();
  });

  it('adds, renames, orders and removes floors, removal only once confirmed', async () => {
    const sent = serve();
    show();
    await edit();
    fireEvent.click(screen.getByRole('button', { name: 'Add floor' }));
    const name = screen.getByRole('textbox', { name: 'Floor name' });
    expect(name.getAttribute('value')).toBe('Floor 2');
    fireEvent.change(name, { target: { value: 'Attic' } });
    fireEvent.blur(name);
    fireEvent.click(screen.getByRole('button', { name: 'Move floor earlier' }));
    expect(floors().textContent).toMatch(/^Attic.*Ground floor/);

    fireEvent.click(screen.getByRole('button', { name: 'Remove floor' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove floor Attic?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove floor' }));
    await vi.waitFor(() => expect(floors().textContent).not.toContain('Attic'));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.click(save());
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.floors.map((floor) => floor.name)).toEqual(['Attic', 'Ground floor']);
  });

  it('keeps the edits and says so when somebody else saved first', async () => {
    serve({
      put: () => ({ status: 409, body: { code: 'inventory-conflict', error: 'conflict' } }),
    });
    show();
    await edit();
    fireEvent.keyDown(roomButton('Garage'), { key: 'ArrowRight' });
    fireEvent.click(save());
    expect(await screen.findByText(/changed somewhere else/)).toBeTruthy();
    expect(save().hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Load the saved version' }));
    expect(save().hasAttribute('disabled')).toBe(true);
  });
});

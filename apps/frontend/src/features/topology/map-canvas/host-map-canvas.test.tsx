// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { HostLink, Service } from '@homora/shared';
import { HostMap } from '../host-map';
import { setLocale } from '@/i18n/index';
import type { HostInventories } from '@/features/topology/hosts';

function setWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
}
beforeEach(() => {
  setLocale('en');
  localStorage.clear();
  setWidth(1440);
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
  );
  HTMLElement.prototype.scrollTo = vi.fn<(options?: ScrollToOptions) => void>() as never;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const card = (id: number, name: string, vmid?: number): Service => ({
  id,
  name,
  url: `https://${name}.test`,
  category: 'Home',
  description: '',
  host: vmid ? { connectionId: 1, node: 'pve1', vmid, type: 'lxc' } : null,
});
const services = [card(1, 'pihole', 100), card(2, 'jellyfin', 100), card(3, 'notes')];
const inventories: HostInventories = {
  1: {
    status: 'ready',
    nodes: [{ name: 'pve1', status: 'online' }],
    guests: [{ vmid: 100, name: 'dns', type: 'lxc', node: 'pve1', status: 'running' }],
  },
};

function setup(patch: Partial<React.ComponentProps<typeof HostMap>> = {}) {
  const edit = {
    onLinkHost: vi.fn<(service: Service, host: HostLink | null) => Promise<boolean>>(
      async () => true,
    ),
    onMarkExternal: vi.fn<(service: Service, external: boolean) => Promise<boolean>>(
      async () => true,
    ),
    onAddDependency: vi.fn<(serviceId: number, dependsOnId: number) => Promise<string | null>>(
      async () => null,
    ),
    onRemoveDependency: vi.fn<(serviceId: number, dependsOnId: number) => Promise<string | null>>(
      async () => null,
    ),
    connectionsLoaded: true,
    onReload: vi.fn<(connectionId: number, refresh?: boolean) => void>(),
  };
  const handlers = {
    onRefresh: vi.fn<() => void>(),
    onListView: vi.fn<() => void>(),
    onOpenCard: vi.fn<(service: Service) => void>(),
    onChangeHost: vi.fn<(service: Service) => void>(),
    onAddService: vi.fn<() => void>(),
  };
  render(
    <HostMap
      services={services}
      connections={[{ id: 1, name: 'Lab' }]}
      inventories={inventories}
      statuses={{}}
      blockedIds={new Set()}
      edit={edit}
      {...handlers}
      {...patch}
    />,
  );
  return { edit, ...handlers };
}
const tile = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}, `) });
const node = () => screen.getByRole('region', { name: 'pve1' });
const edge = () => document.querySelector('svg path[marker-end]')!;
const grip = () => screen.getByRole('button', { name: 'Move pve1' });
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const saved = () => JSON.parse(localStorage.getItem('homora-map-positions-host') ?? 'null');

it('moves a host with the arrow keys, remembers it, and can undo or arrange again', () => {
  setup();
  expect(node().style.left).toBe('0px');
  expect(button('Auto arrange').disabled).toBe(true);
  expect(button('Undo move').disabled).toBe(true);
  fireEvent.keyDown(grip(), { key: 'ArrowRight' });
  fireEvent.keyDown(grip(), { key: 'ArrowDown', shiftKey: true });
  expect(node().style.left).toBe('20px');
  expect(node().style.top).toBe('100px');
  expect(saved()['node:1:pve1'] ?? Object.values(saved())[0]).toEqual({ x: 20, y: 100 });
  cleanup();
  setup();
  expect(node().style.left).toBe('20px');
  fireEvent.keyDown(grip(), { key: 'ArrowRight' });
  fireEvent.keyDown(grip(), { key: 'z', ctrlKey: true });
  expect(node().style.left).toBe('20px');
  fireEvent.click(button('Auto arrange'));
  expect(node().style.left).toBe('0px');
  expect(saved()).toBeNull();
  fireEvent.click(button('Undo move'));
  expect(node().style.left).toBe('20px');
});

it('drags a host by its header and saves where it was dropped', () => {
  setup();
  const header = grip().parentElement!;
  fireEvent.pointerDown(header, { clientX: 10, clientY: 10, pointerId: 1, pointerType: 'mouse' });
  fireEvent.pointerMove(header, { clientX: 110, clientY: 60, pointerId: 1 });
  expect(saved()).toBeNull();
  fireEvent.pointerUp(header, { pointerId: 1 });
  expect(node().style.left).toBe('100px');
  expect(node().style.top).toBe('50px');
  expect(saved()).not.toBeNull();
});

it('drags a host by its handle, including by touch', () => {
  setup();
  const handle = grip();
  fireEvent.pointerDown(handle, { clientX: 10, clientY: 10, pointerId: 1, pointerType: 'touch' });
  fireEvent.pointerMove(handle, { clientX: 70, clientY: 40, pointerId: 1 });
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(node().style.left).toBe('60px');
  expect(node().style.top).toBe('30px');
});

it('ignores saved positions it cannot read', () => {
  localStorage.setItem('homora-map-positions-host', '{"x": "nonsense"');
  setup();
  expect(node().style.left).toBe('0px');
});

it('cannot be arranged or connected on a phone', () => {
  setWidth(500);
  setup();
  fireEvent.click(button('Open the map anyway'));
  expect(screen.queryByRole('button', { name: 'Move pve1' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Auto arrange' })).toBeNull();
  expect(screen.queryByRole('button', { name: /^Drag from/ })).toBeNull();
});

const handle = () =>
  screen.getByRole('button', { name: 'Drag from notes to a service it depends on' });

it('records a dependency by dragging from one service to another', async () => {
  const { edit } = setup();
  document.elementFromPoint = vi.fn<(x: number, y: number) => Element | null>(() => tile('pihole'));
  fireEvent.pointerDown(handle(), { clientX: 0, clientY: 0, pointerId: 1 });
  fireEvent.pointerMove(handle(), { clientX: 80, clientY: 40, pointerId: 1 });
  fireEvent.pointerUp(handle(), { clientX: 80, clientY: 40, pointerId: 1 });
  fireEvent.click(handle());
  await waitFor(() => expect(edit.onAddDependency).toHaveBeenCalledWith(3, 1));
  expect(screen.queryByText('Pick the service that notes depends on.')).toBeNull();
});

it('records nothing when the line is dropped away from a service, and a click starts picking', () => {
  const { edit } = setup();
  document.elementFromPoint = vi.fn<(x: number, y: number) => Element | null>(() => document.body);
  fireEvent.pointerDown(handle(), { clientX: 0, clientY: 0, pointerId: 1 });
  fireEvent.pointerMove(handle(), { clientX: 80, clientY: 40, pointerId: 1 });
  fireEvent.pointerUp(handle(), { clientX: 80, clientY: 40, pointerId: 1 });
  expect(edit.onAddDependency).not.toHaveBeenCalled();
  fireEvent.pointerDown(handle(), { clientX: 0, clientY: 0, pointerId: 2 });
  fireEvent.pointerUp(handle(), { clientX: 0, clientY: 0, pointerId: 2 });
  fireEvent.click(handle());
  expect(screen.getByText('Pick the service that notes depends on.')).toBeTruthy();
});

it('highlights the connections of the service being pointed at', () => {
  setup({ dependencies: [{ serviceId: 2, dependsOnId: 1 }] });
  expect(edge().getAttribute('stroke-width')).toBe('1.5');
  fireEvent.pointerEnter(tile('pihole'));
  expect(edge().getAttribute('stroke-width')).toBe('2.5');
  expect(tile('jellyfin').className).toContain('border-primary');
  fireEvent.pointerLeave(tile('pihole'));
  expect(edge().getAttribute('stroke-width')).toBe('1.5');
});

it('opens a menu on a service, and "See details" keeps the details open', async () => {
  const { onChangeHost } = setup();
  fireEvent.contextMenu(tile('notes'));
  expect(await screen.findByRole('menuitem', { name: 'Open service' })).toBeTruthy();
  fireEvent.click(screen.getByRole('menuitem', { name: 'See details' }));
  expect(screen.getByRole('complementary', { name: 'Details' })).toBeTruthy();
  fireEvent.contextMenu(tile('notes'));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
  expect(onChangeHost).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
});

it('zooms with Ctrl and the wheel, and leaves a plain wheel to scrolling', async () => {
  setup();
  const canvas = screen.getByRole('region', { name: 'Map of services by host' });
  fireEvent.wheel(canvas, { deltaY: -100 });
  expect(screen.getByText('Zoom 100%')).toBeTruthy();
  // happy-dom drops the modifier keys of a wheel event.
  const zoom = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });
  Object.defineProperty(zoom, 'ctrlKey', { value: true });
  fireEvent(canvas, zoom);
  expect(zoom.defaultPrevented).toBe(true);
  expect(await screen.findByText('Zoom 122%')).toBeTruthy();
});

it('groups by dashboard group when there is no host connection', () => {
  setup({ connections: [], inventories: {} });
  expect(screen.getByRole('region', { name: 'Map of services by group' })).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Home' })).toBeTruthy();
});

it('adds a service from the map', () => {
  const { onAddService } = setup();
  fireEvent.click(button('New service'));
  expect(onAddService).toHaveBeenCalled();
});

it('zooms with keyboard shortcuts and ignores keys while typing in search', () => {
  setup();
  expect(screen.getByText('Zoom 100%')).toBeTruthy();
  fireEvent.keyDown(window, { key: '+' });
  expect(screen.getByText('Zoom 110%')).toBeTruthy();
  fireEvent.keyDown(window, { key: '-' });
  expect(screen.getByText('Zoom 100%')).toBeTruthy();
  fireEvent.keyDown(window, { key: '+' });
  expect(screen.getByText('Zoom 110%')).toBeTruthy();
  fireEvent.keyDown(window, { key: '0' });
  expect(screen.getByText('Zoom 100%')).toBeTruthy();

  const search = screen.getByRole('searchbox', { name: 'Find a service or guest' });
  fireEvent.keyDown(search, { key: '+' });
  expect(screen.getByText('Zoom 100%')).toBeTruthy();
});

it('renders the status legend and clears active search filters', () => {
  setup();
  expect(screen.getByRole('list', { name: 'Status legend' })).toBeTruthy();
  const search = screen.getByRole('searchbox', { name: 'Find a service or guest' });
  fireEvent.change(search, { target: { value: 'does-not-exist' } });
  expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
  expect(clearButtons.length).toBeGreaterThanOrEqual(1);
  fireEvent.click(clearButtons[0]!);
  expect((search as HTMLInputElement).value).toBe('');
  expect(screen.queryByText(/Nothing matches/)).toBeNull();
});

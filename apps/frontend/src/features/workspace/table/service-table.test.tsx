// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { Service } from '@homora/shared';
import { setLocale } from '@/i18n';
import { KeepFocus } from '../keep-focus';
import { ServiceTable } from './service-table';
import type { TableSources } from './table-rows';

const service = (id: number, name: string): Service =>
  ({ id, name, category: 'Lab', url: `http://${name}.example/`, description: '' }) as Service;
const services = [service(1, 'alpha'), service(2, 'beta'), service(3, 'gamma')];
const sources = (latency: number[]): TableSources => ({
  statuses: Object.fromEntries(
    latency.map((latencyMs, at) => [
      at + 1,
      { status: 'available' as const, lastAttempt: null, latencyMs },
    ]),
  ),
  blockedIds: new Set(),
  uptime: {},
});

beforeEach(() => {
  setLocale('en');
  localStorage.clear();
});
afterEach(cleanup);

const table = (latency: number[], stale = false) => (
  <KeepFocus>
    <ServiceTable
      services={services}
      sources={sources(latency)}
      uptimeRange="24h"
      stale={stale}
      onDetails={vi.fn<(item: Service) => void>()}
    />
  </KeepFocus>
);
const names = () =>
  screen.getAllByRole('rowheader').map((cell) => within(cell).getByRole('link').title);
const header = (name: RegExp) => screen.getByRole('columnheader', { name });
const headers = () => screen.getAllByRole('columnheader').map((cell) => cell.textContent);

it('sorts by a column, says the direction and returns to the saved order', () => {
  render(table([30, 10, 20]));
  expect(names()).toEqual(['alpha', 'beta', 'gamma']);
  const sortByLatency = within(header(/^Latency/)).getByRole('button');
  fireEvent.click(sortByLatency);
  expect(header(/^Latency/).getAttribute('aria-sort')).toBe('ascending');
  expect(names()).toEqual(['beta', 'gamma', 'alpha']);
  fireEvent.click(sortByLatency);
  expect(names()).toEqual(['alpha', 'gamma', 'beta']);
  fireEvent.click(sortByLatency);
  expect(header(/^Latency/).getAttribute('aria-sort')).toBe('none');
  expect(names()).toEqual(['alpha', 'beta', 'gamma']);
});

it('hides and reorders optional columns, remembers them and restores the defaults', () => {
  const first = render(table([30, 10, 20]));
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show Group' }));
  fireEvent.click(screen.getByRole('button', { name: 'Move Uptime (24 h) left' }));
  expect(headers()).toEqual(['Name', 'State', 'Uptime (24 h)', 'Latency', 'Last check']);
  first.unmount();
  render(table([30, 10, 20]));
  expect(headers()).toEqual(['Name', 'State', 'Uptime (24 h)', 'Latency', 'Last check']);
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  fireEvent.click(screen.getByRole('button', { name: 'Restore default table' }));
  expect(headers()).toEqual(['Name', 'State', 'Group', 'Latency', 'Uptime (24 h)', 'Last check']);
});

it('keeps focus on a row that a refresh moves, and marks values that could not be refreshed', () => {
  const view = render(table([10, 20, 30]));
  fireEvent.click(within(header(/^Latency/)).getByRole('button'));
  const link = screen.getByRole('link', { name: /^alpha/ });
  link.focus();
  view.rerender(table([90, 20, 30], true));
  expect(names()).toEqual(['beta', 'gamma', 'alpha']);
  expect(document.activeElement).toBe(link);
  expect(screen.getAllByText('stale')).toHaveLength(3);
  expect(screen.getAllByText('No data').length).toBeGreaterThan(0);
});

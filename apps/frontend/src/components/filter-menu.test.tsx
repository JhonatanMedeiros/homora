// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FilterMenu } from './filter-menu';

afterEach(cleanup);

const groups = [
  {
    id: 'status',
    label: 'Status',
    options: [
      { value: 'down', label: 'Offline', selected: true, count: 2, dot: 'down' as const },
      { value: 'ok', label: 'Online', selected: false, count: 10, dot: 'ok' as const },
    ],
  },
  {
    id: 'tag',
    label: 'Tag',
    options: [{ value: 'media', label: '#media', selected: true }],
  },
];

it('opens grouped options, collapses groups, searches, toggles and removes chips', () => {
  const onToggle = vi.fn<(groupId: string, value: string) => void>();
  const onClearAll = vi.fn<() => void>();
  const onRemoveStatus = vi.fn<() => void>();
  const onRemoveTag = vi.fn<() => void>();

  render(
    <FilterMenu
      groups={groups}
      chips={[
        { id: 'status', groupLabel: 'Status', label: 'Offline', onRemove: onRemoveStatus },
        { id: 'tag', groupLabel: 'Tag', label: '#media', onRemove: onRemoveTag },
      ]}
      onToggle={onToggle}
      onClearAll={onClearAll}
      triggerLabel="Filters"
      searchPlaceholder="Search filters..."
      emptyLabel="No matching filters."
      clearAllLabel="Clear all"
      removeLabel={(label) => `Remove ${label}`}
    />,
  );

  expect(screen.getByText('Offline')).toBeTruthy();
  expect(screen.getByText('#media')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Remove Status: Offline' }));
  expect(onRemoveStatus).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
  expect(onClearAll).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
  const statusToggle = screen.getByRole('button', { name: 'Status' });
  expect(statusToggle.getAttribute('aria-expanded')).toBe('true');

  // Collapsing hides the group's items until expanded or searched.
  fireEvent.click(statusToggle);
  expect(statusToggle.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByText('Online')).toBeNull();

  // Searching reveals matching items even in a collapsed group.
  fireEvent.change(screen.getByPlaceholderText('Search filters...'), {
    target: { value: 'Online' },
  });
  fireEvent.click(screen.getByText('Online'));
  expect(onToggle).toHaveBeenCalledWith('status', 'ok');
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Service } from '@homora/shared';
import { setLocale } from '@/i18n';
import { BulkActionBar } from './bulk-action-bar';

afterEach(() => {
  cleanup();
  setLocale('pt-BR');
});

const sample: Service = {
  id: 1,
  name: 'Grafana',
  url: 'http://grafana.local',
  category: 'Monitoring',
  description: '',
};

it('triggers bulk group move, tag add and 1 h maintenance actions', () => {
  setLocale('en');
  const onMoveToGroup = vi.fn<(group: string) => void>();
  const onAddTag = vi.fn<(tag: string) => void>();
  const onScheduleMaintenance = vi.fn<() => void>();
  const onClear = vi.fn<() => void>();

  render(
    <BulkActionBar
      selected={[sample]}
      totalCount={3}
      categories={['Monitoring', 'Infra']}
      busy={false}
      onSelectAll={vi.fn<() => void>()}
      onClear={onClear}
      onMoveToGroup={onMoveToGroup}
      onAddTag={onAddTag}
      onScheduleMaintenance={onScheduleMaintenance}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Move to group' }));
  fireEvent.click(screen.getByRole('option', { name: 'Infra' }));
  expect(onMoveToGroup).toHaveBeenCalledWith('Infra');

  fireEvent.click(screen.getByRole('button', { name: 'Add tag' }));
  fireEvent.change(screen.getByLabelText('Add tag'), { target: { value: 'core' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply tag' }));
  expect(onAddTag).toHaveBeenCalledWith('core');

  fireEvent.click(screen.getByRole('button', { name: 'Maintenance 1 h' }));
  expect(onScheduleMaintenance).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onClear).toHaveBeenCalledTimes(1);
});

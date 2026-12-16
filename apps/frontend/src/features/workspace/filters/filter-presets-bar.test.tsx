// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { FilterPresetsBar } from './filter-presets-bar';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setLocale('pt-BR');
});

it('saves, applies and removes a filter preset', () => {
  setLocale('en');
  const onApply = vi.fn<() => void>();
  render(
    <FilterPresetsBar
      active={{ statusFilter: 'down', category: 'Infra', tag: null, favoritesOnly: false }}
      onApply={onApply}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Save view' }));
  fireEvent.change(screen.getByLabelText('View name'), { target: { value: 'Offline infra' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  const chip = screen.getByRole('button', { name: 'Offline infra' });
  fireEvent.click(chip);
  expect(onApply).toHaveBeenCalledWith({
    statusFilter: 'down',
    category: 'Infra',
    tag: null,
    favoritesOnly: false,
  });

  fireEvent.click(screen.getByRole('button', { name: 'Remove saved view Offline infra' }));
  expect(screen.queryByRole('button', { name: 'Offline infra' })).toBeNull();
});

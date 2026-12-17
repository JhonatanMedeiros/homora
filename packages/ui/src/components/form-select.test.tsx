// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormSelect, FormSelectLabelsProvider, FormSelectOption } from './form-select';

afterEach(cleanup);

function makeOptions(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    value: `item-${index + 1}`,
    label: `Option ${index + 1}`,
  }));
}

describe('FormSelect', () => {
  it('omits search when there are fewer than 8 options in auto mode', () => {
    const onChange = vi.fn<(event: { target: { value: string } }) => void>();
    render(
      <FormSelect aria-label="Status" value="open" onChange={onChange}>
        <FormSelectOption value="">All</FormSelectOption>
        <FormSelectOption value="open">Open</FormSelectOption>
        <FormSelectOption value="closed">Closed</FormSelectOption>
      </FormSelect>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Status' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(screen.queryByPlaceholderText('Search...')).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Closed' }));
    expect(onChange).toHaveBeenCalledWith({ target: { value: 'closed' } });
  });

  it('enables search automatically at 8 or more options and filters without accents', async () => {
    const onChange = vi.fn<(event: { target: { value: string } }) => void>();
    const options = [...makeOptions(7), { value: 'br-sp', label: 'América/São Paulo' }];
    render(
      <FormSelect aria-label="Time zone" value="item-1" onChange={onChange}>
        {options.map((option) => (
          <FormSelectOption key={option.value} value={option.value}>
            {option.label}
          </FormSelectOption>
        ))}
      </FormSelect>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Time zone' });
    expect(trigger.textContent).toBe('Option 1');

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const search = await screen.findByPlaceholderText('Search...');
    fireEvent.change(search, { target: { value: 'sao paulo' } });

    expect(screen.queryByRole('option', { name: 'Option 1' })).toBeNull();
    const match = screen.getByRole('option', { name: 'América/São Paulo' });
    fireEvent.keyDown(match, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith({ target: { value: 'br-sp' } });
  });

  it('shows empty state when no option matches and resets query on reopen', async () => {
    render(
      <FormSelect
        aria-label="City"
        value=""
        placeholder="Pick a city"
        searchable
        onChange={vi.fn<() => void>()}
      >
        <FormSelectOption value="lisbon">Lisbon</FormSelectOption>
        <FormSelectOption value="porto">Porto</FormSelectOption>
      </FormSelect>,
    );

    const trigger = screen.getByRole('combobox', { name: 'City' });
    expect(trigger.textContent).toBe('Pick a city');

    fireEvent.click(trigger);
    const search = await screen.findByPlaceholderText('Search...');
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(screen.getByText('No results found.')).toBeTruthy();

    fireEvent.keyDown(search, { key: 'Escape' });
    fireEvent.click(trigger);
    expect((await screen.findByPlaceholderText('Search...')).getAttribute('value')).toBe('');
    expect(screen.getByRole('option', { name: 'Lisbon' })).toBeTruthy();
  });

  it('respects searchable={false} even when there are 8 or more options', () => {
    render(
      <FormSelect
        aria-label="Weekday"
        value="item-1"
        searchable={false}
        onChange={vi.fn<() => void>()}
      >
        {makeOptions(8).map((option) => (
          <FormSelectOption key={option.value} value={option.value}>
            {option.label}
          </FormSelectOption>
        ))}
      </FormSelect>,
    );

    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Weekday' }), { key: 'ArrowDown' });
    expect(screen.queryByPlaceholderText('Search...')).toBeNull();
  });

  it('uses localized defaults from FormSelectLabelsProvider', async () => {
    render(
      <FormSelectLabelsProvider searchPlaceholder="Buscar..." emptyLabel="Nada encontrado.">
        <FormSelect aria-label="Serviço" value="a" searchable onChange={vi.fn<() => void>()}>
          <FormSelectOption value="a">Grafana</FormSelectOption>
        </FormSelect>
      </FormSelectLabelsProvider>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Serviço' }));
    const search = await screen.findByPlaceholderText('Buscar...');
    fireEvent.change(search, { target: { value: 'xyz' } });
    expect(screen.getByText('Nada encontrado.')).toBeTruthy();
  });
});

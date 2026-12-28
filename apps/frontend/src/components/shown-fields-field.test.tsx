// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { integrationDefinitions, resolveWidget } from '@homora/integrations';
import { localWidgetTypes } from '@homora/widgets/registry';
import { summaryWidgetTypes } from '@homora/widgets/summary';
import { setLocale } from '@/i18n';
import { en } from '@/i18n/en';
import { ptBR } from '@/i18n/pt-br';
import { ShownFieldsField } from './shown-fields-field';

beforeEach(() => setLocale('en'));
afterEach(cleanup);

const checkbox = (name: string) => screen.getByRole('checkbox', { name });
const disabled = (name: string) => (checkbox(name) as HTMLButtonElement).disabled;

it('names everything that can be hidden in both languages', () => {
  const types = [
    ...localWidgetTypes,
    ...summaryWidgetTypes,
    ...integrationDefinitions.map(({ type }) => type),
  ];
  for (const type of types)
    for (const { label } of resolveWidget(type)!.fields) {
      expect(Object.keys(en), type).toContain(label);
      expect(Object.keys(ptBR), type).toContain(label);
    }
});

it('hides what is unchecked and offers to show everything again', () => {
  const change = vi.fn<(hidden: string[]) => void>();
  render(<ShownFieldsField type="weather" hidden={['wind']} onChange={change} />);
  expect(checkbox('Wind').getAttribute('aria-checked')).toBe('false');
  fireEvent.click(checkbox('Humidity'));
  expect(change).toHaveBeenLastCalledWith(['wind', 'humidity']);
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
  expect(change).toHaveBeenLastCalledWith([]);
});

it('keeps one value on a connection widget, which is nothing but its values', () => {
  render(
    <ShownFieldsField
      type="proxmox"
      hidden={['vms', 'lxc', 'cpu', 'memory']}
      onChange={vi.fn<(hidden: string[]) => void>()}
    />,
  );
  expect(disabled('Disk')).toBe(true);
  expect(disabled('CPU')).toBe(false);
  expect(screen.getByText('At least one stays selected.')).toBeTruthy();
});

it('offers nothing for a widget with a single piece of content', () => {
  const { container } = render(
    <ShownFieldsField type="note" hidden={[]} onChange={vi.fn<(hidden: string[]) => void>()} />,
  );
  expect(container.innerHTML).toBe('');
});

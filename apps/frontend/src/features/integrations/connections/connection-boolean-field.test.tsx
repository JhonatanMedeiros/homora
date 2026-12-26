// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ManifestField } from '@homora/integrations';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { ConnectionBooleanField } from './connection-form';
import { flagsFrom } from './connection-model';

afterEach(cleanup);

const field: ManifestField = {
  key: 'readExtra',
  kind: 'boolean',
  label: 'Read extra',
  required: false,
  help: 'Reads one more list.',
  warning: 'The permission can also change settings. Homora only reads.',
  warningKey: 'integration.example.readExtra.warning',
};

function Harness() {
  const [checked, setChecked] = useState(false);
  return (
    <ConnectionBooleanField
      type="example"
      field={field}
      checked={checked}
      onCheckedChange={setChecked}
    />
  );
}

it('keeps help on the checkbox and shows the warning only while it is on', () => {
  setLocale('en');
  render(<Harness />);
  const box = screen.getByRole('checkbox', { name: 'Read extra' });
  expect(box.tagName).toBe('BUTTON');
  expect(box.tabIndex).toBe(0);
  box.focus();
  expect(document.activeElement).toBe(box);
  expect(box.getAttribute('aria-describedby')).toBe('connection-field-readExtra-help');
  expect(screen.getByText('Reads one more list.')).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();

  fireEvent.click(box);
  expect(box.getAttribute('aria-checked')).toBe('true');
  const warning = screen.getByRole('status');
  expect(warning.textContent).toBe('The permission can also change settings. Homora only reads.');
  expect(box.getAttribute('aria-describedby')).toBe(
    'connection-field-readExtra-help connection-field-readExtra-warning',
  );

  fireEvent.click(screen.getByText('Read extra'));
  expect(box.getAttribute('aria-checked')).toBe('false');
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByText('Reads one more list.')).toBeTruthy();
});

it('uses the English warning when the translation key is missing', () => {
  setLocale('pt-BR');
  render(<Harness />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Read extra' }));
  expect(screen.getByRole('status').textContent).toBe(
    'The permission can also change settings. Homora only reads.',
  );
});

it('reads only an exact true from a portable suggestion', () => {
  const fields = [field, { key: 'slug', kind: 'text' as const }];
  expect(flagsFrom(fields, {})).toEqual({ readExtra: false });
  expect(flagsFrom(fields, { readExtra: true, slug: 'home' })).toEqual({ readExtra: true });
  expect(flagsFrom(fields, { readExtra: 'true' })).toEqual({ readExtra: false });
  expect(flagsFrom(fields, { readExtra: false })).toEqual({ readExtra: false });
});

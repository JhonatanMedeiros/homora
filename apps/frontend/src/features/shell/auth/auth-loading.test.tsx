// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { AuthLoading } from './auth-loading';

beforeEach(() => setLocale('en'));
afterEach(cleanup);

it('keeps the boot mark and the name, without a spinner', () => {
  render(<AuthLoading />);
  const gate = document.querySelector('.auth-loading');
  expect(screen.getByRole('status').textContent).toBe('Connecting...');
  expect(gate?.querySelector('svg')?.getAttribute('width')).toBe('40');
  expect(gate?.querySelector('.auth-gate-ember')).toBeTruthy();
  expect(gate?.querySelector('.auth-gate-word')?.textContent).toBe('Homora');
  expect(gate?.querySelector('.border-t-primary')).toBeNull();
});

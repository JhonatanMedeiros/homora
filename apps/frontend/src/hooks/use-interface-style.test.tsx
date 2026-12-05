// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { initInterfaceStyle, useInterfaceStyle } from './use-interface-style';

function StyleChoice() {
  const { style, setStyle } = useInterfaceStyle();
  return <button onClick={() => setStyle('linear')}>{style}</button>;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.interfaceStyle;
});

it('defaults to classic and restores the chosen style on initialization', () => {
  initInterfaceStyle();
  render(<StyleChoice />);
  fireEvent.click(screen.getByRole('button', { name: 'classic' }));
  expect(document.documentElement.dataset.interfaceStyle).toBe('linear');
  expect(localStorage.getItem('homora-interface-style')).toBe('linear');
  delete document.documentElement.dataset.interfaceStyle;
  initInterfaceStyle();
  expect(document.documentElement.dataset.interfaceStyle).toBe('linear');
});

it('falls back to classic for an unrecognized saved value', () => {
  localStorage.setItem('homora-interface-style', 'invalid');
  initInterfaceStyle();
  expect(document.documentElement.dataset.interfaceStyle).toBe('classic');
});

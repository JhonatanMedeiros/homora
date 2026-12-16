// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { DEFAULT_APPEARANCE } from '@homora/shared';
import { usePageAppearance } from '@/lib/page-appearance-scope';
import { adoptAppearance, resetAppearanceStore } from '../appearance/use-appearance';

afterEach(() => {
  cleanup();
  resetAppearanceStore();
});

function Screen({ page }: { page: number | null }) {
  usePageAppearance(page);
  return null;
}

const painted = () => document.documentElement.style.getPropertyValue('--ap-background-light');

it('paints a page with its look only while that page is on screen', () => {
  const cool = { ...DEFAULT_APPEARANCE, surface: 'cool' as const };
  act(() => adoptAppearance(DEFAULT_APPEARANCE, { pages: { 2: cool } }));
  expect(painted()).toBe('');

  const screen = render(<Screen page={2} />);
  expect(painted()).toBe('#f7f9fc');
  screen.rerender(<Screen page={3} />);
  expect(painted()).toBe('');
  screen.rerender(<Screen page={2} />);
  // A newer look of the page arrives while it is on screen.
  act(() =>
    adoptAppearance(DEFAULT_APPEARANCE, { pages: { 2: { ...cool, surface: 'warm' as const } } }),
  );
  expect(painted()).not.toBe('#f7f9fc');
  expect(painted()).not.toBe('');
  // Settings and every other screen have no page.
  screen.unmount();
  expect(painted()).toBe('');
});

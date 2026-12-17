// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { AnimatedNumber } from './animated-number';

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
  vi.restoreAllMocks();
});

it('renders the initial value immediately and snaps immediately under reduced motion', () => {
  document.documentElement.dataset.motion = 'reduced';
  const { rerender } = render(<AnimatedNumber value={12} />);
  expect(screen.getByText('12')).toBeTruthy();

  rerender(<AnimatedNumber value={42} />);
  expect(screen.getByText('42')).toBeTruthy();
});

it('interpolates values via requestAnimationFrame when motion is enabled', () => {
  let timestamp = 0;
  let nextFrame: FrameRequestCallback | null = null;
  vi.spyOn(performance, 'now').mockImplementation(() => timestamp);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    nextFrame = cb;
    return 1;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

  const { rerender } = render(<AnimatedNumber value={0} duration={200} />);
  expect(screen.getByText('0')).toBeTruthy();

  rerender(<AnimatedNumber value={100} duration={200} />);
  expect(nextFrame).not.toBeNull();

  act(() => {
    timestamp = 100;
    nextFrame?.(100);
  });
  expect(screen.getByText('88')).toBeTruthy();

  act(() => {
    timestamp = 220;
    nextFrame?.(220);
  });
  expect(screen.getByText('100')).toBeTruthy();
});

// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  initMotionPreference,
  prefersReducedMotion,
  useMotionPreference,
} from './use-motion-preference';

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.motion;
});

it('defaults to system motion and switches cleanly to reduced motion', () => {
  initMotionPreference();
  expect(document.documentElement.dataset.motion).toBeUndefined();

  const { result } = renderHook(() => useMotionPreference());
  expect(result.current.motion).toBe('system');

  act(() => result.current.setMotion('reduced'));
  expect(result.current.motion).toBe('reduced');
  expect(document.documentElement.dataset.motion).toBe('reduced');
  expect(prefersReducedMotion()).toBe(true);
  expect(localStorage.getItem('homora-motion')).toBe('reduced');

  delete document.documentElement.dataset.motion;
  initMotionPreference();
  expect(document.documentElement.dataset.motion).toBe('reduced');

  act(() => result.current.setMotion('system'));
  expect(result.current.motion).toBe('system');
  expect(document.documentElement.dataset.motion).toBeUndefined();
});

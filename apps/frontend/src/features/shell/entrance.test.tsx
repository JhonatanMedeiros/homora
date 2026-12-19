// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { readStorage, writeStorage } from '@/lib/app-storage';
import { AppShell } from './app-shell';
import {
  FRAME_MS,
  WINDOWS_CAP_MS,
  clearEntrance,
  entranceThisVisit,
  rememberEntrance,
} from './entrance';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('@/features/agents/use-pending-proposals', () => ({ usePendingProposals: () => 0 }));
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('@/hooks/use-build-version', () => ({
  useBuildVersion: () => ({ version: '0.1.0', releaseTag: 'v0.1.0' }),
  releaseUrl: (tag: string) => `https://github.com/JhonatanMedeiros/homora/releases/tag/${tag}`,
}));
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('@/features/shell/releases/use-release-feed', () => ({
  useReleaseFeed: () => ({ status: 'ready', demo: false, releases: [], retry: () => {} }),
}));

const KEY = 'homora-entered';

function shell() {
  return (
    <AppShell
      tab="home"
      active="home"
      onNavigate={() => {}}
      onTvMode={() => {}}
      onNewService={() => {}}
      onLogout={() => {}}
      onOpenPalette={() => {}}
      profile={{ name: 'Alex', email: 'alex@example.test', twoFactorEnabled: false }}
    >
      <div>Home</div>
    </AppShell>
  );
}

beforeEach(() => {
  setLocale('en');
  clearEntrance();
  delete document.documentElement.dataset.motion;
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  clearEntrance();
  delete document.documentElement.dataset.motion;
});

it('plays once per sign-in and again after sign-out', () => {
  expect(entranceThisVisit()).toBe(true);
  expect(entranceThisVisit()).toBe(true);
  rememberEntrance();
  expect(readStorage(KEY, 'session')).toBe('1');
  clearEntrance();
  expect(readStorage(KEY, 'session')).toBeNull();
  expect(entranceThisVisit()).toBe(true);
});

it('does not play again after a refresh in the same tab', () => {
  writeStorage(KEY, '1', 'session');
  expect(entranceThisVisit()).toBe(false);
  rememberEntrance();
  expect(readStorage(KEY, 'session')).toBe('1');
});

it('stays still when Homora reduces motion', () => {
  document.documentElement.dataset.motion = 'reduced';
  expect(entranceThisVisit()).toBe(false);
  rememberEntrance();
  expect(readStorage(KEY, 'session')).toBeNull();
});

it('stays still when the device asks for reduced motion', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() {
      return false;
    },
    onchange: null,
  }));
  expect(entranceThisVisit()).toBe(false);
});

it('marks the shell for one entrance, then lets later navigation use the short motion', () => {
  vi.useFakeTimers();
  render(shell());
  expect(document.querySelector('[data-enter]')).toBeTruthy();
  expect(document.querySelector('[data-light]')).toBeTruthy();
  expect(readStorage(KEY, 'session')).toBe('1');
  act(() => {
    vi.advanceTimersByTime(FRAME_MS);
  });
  expect(document.querySelector('[data-enter]')).toBeNull();
  expect(document.querySelector('[data-light]')).toBeTruthy();
  act(() => {
    vi.advanceTimersByTime(WINDOWS_CAP_MS - FRAME_MS);
  });
  expect(document.querySelector('[data-light]')).toBeNull();
});

it('does not mark the shell when motion is reduced', () => {
  document.documentElement.dataset.motion = 'reduced';
  render(shell());
  expect(document.querySelector('[data-enter]')).toBeNull();
  expect(document.querySelector('[data-light]')).toBeNull();
  expect(readStorage(KEY, 'session')).toBeNull();
});

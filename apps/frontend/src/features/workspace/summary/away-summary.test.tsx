// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Incident } from '@homora/shared';
import { setLocale } from '@/i18n';
import { AwaySummary } from './away-summary';
import { AWAY_MIN_MS, AWAY_STORAGE_KEY } from './away-summary-model';

const NOW = 1_800_000_000_000;

const incident = (id: number, startedAt: number, reason: string): Incident => ({
  id,
  serviceId: id,
  startedAt,
  endedAt: null,
  reason,
  httpStatus: null,
  failedChecks: 2,
  origin: 'automatic',
});

beforeEach(() => {
  setLocale('en');
  window.localStorage.clear();
  vi.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

it('stays hidden on first visit and records the visit timestamp', () => {
  render(
    <AwaySummary
      openIncidents={{ 1: incident(1, NOW - 10_000, 'http-500') }}
      maintenanceWindows={[]}
      pendingProposals={2}
      now={NOW}
      onNavigate={vi.fn<(path: string) => void>()}
    />,
  );
  expect(screen.queryByRole('region', { name: 'While you were away' })).toBeNull();
  expect(window.localStorage.getItem(AWAY_STORAGE_KEY)).toBe(String(NOW));
});

it('stays hidden when returning in under an hour or when everything stayed calm', () => {
  window.localStorage.setItem(AWAY_STORAGE_KEY, String(NOW - AWAY_MIN_MS + 60_000));
  const { unmount } = render(
    <AwaySummary
      openIncidents={{ 1: incident(1, NOW - 10_000, 'http-500') }}
      maintenanceWindows={[]}
      pendingProposals={1}
      now={NOW}
      onNavigate={vi.fn<(path: string) => void>()}
    />,
  );
  expect(screen.queryByRole('region', { name: 'While you were away' })).toBeNull();
  unmount();

  window.localStorage.setItem(AWAY_STORAGE_KEY, String(NOW - 3 * AWAY_MIN_MS));
  render(
    <AwaySummary
      openIncidents={{}}
      maintenanceWindows={[]}
      pendingProposals={0}
      now={NOW}
      onNavigate={vi.fn<(path: string) => void>()}
    />,
  );
  expect(screen.queryByRole('region', { name: 'While you were away' })).toBeNull();
});

it('summarizes incidents, maintenance and proposals after an absence and dismisses cleanly', () => {
  const since = NOW - 4 * AWAY_MIN_MS;
  window.localStorage.setItem(AWAY_STORAGE_KEY, String(since));
  const onNavigate = vi.fn<(path: string) => void>();

  render(
    <AwaySummary
      openIncidents={{
        1: incident(1, NOW - 100_000, 'no-response'),
        2: incident(2, NOW - 50_000, 'http-502'),
      }}
      maintenanceWindows={[
        {
          id: 10,
          serviceId: 3,
          startsAt: NOW - 600_000,
          endsAt: NOW + 600_000,
          note: 'Kernel update',
        },
      ]}
      pendingProposals={0}
      now={NOW}
      onNavigate={onNavigate}
    />,
  );

  expect(screen.getByRole('region', { name: 'While you were away' })).toBeTruthy();
  expect(screen.getByText('2 open incidents need a look')).toBeTruthy();
  expect(screen.getByText('1 maintenance window is active now')).toBeTruthy();
  // Works cleanly without AI agents: omits the proposals row when none wait.
  expect(screen.queryByText(/proposal/i)).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Review incidents' }));
  expect(onNavigate).toHaveBeenCalledWith('/manage/alerts');
  expect(screen.queryByRole('region', { name: 'While you were away' })).toBeNull();
  expect(window.localStorage.getItem(AWAY_STORAGE_KEY)).toBe(String(NOW));
});

it('dismisses without navigating when pressing the close button', () => {
  window.localStorage.setItem(AWAY_STORAGE_KEY, String(NOW - 2 * AWAY_MIN_MS));
  const onNavigate = vi.fn<(path: string) => void>();

  render(
    <AwaySummary
      openIncidents={{}}
      maintenanceWindows={[]}
      pendingProposals={3}
      now={NOW}
      onNavigate={onNavigate}
    />,
  );

  expect(screen.getByText('3 agent proposals waiting for review')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss summary' }));
  expect(screen.queryByRole('region', { name: 'While you were away' })).toBeNull();
  expect(onNavigate).not.toHaveBeenCalled();
});

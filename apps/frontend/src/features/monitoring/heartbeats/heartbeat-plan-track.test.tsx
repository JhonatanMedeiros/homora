// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Heartbeat } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { HeartbeatPlanTrack, HeartbeatRunTrack } from './heartbeat-plan-track';

afterEach(cleanup);

function makeHeartbeat(overrides: Partial<Heartbeat> = {}): Heartbeat {
  return {
    id: 1,
    name: 'Nightly backup',
    serviceId: null,
    schedule: { kind: 'interval', intervalMs: 60 * 60_000, anchor: 0 },
    isPublic: false,
    requiresToken: false,
    toleranceMs: 15 * 60_000,
    maxRuntimeMs: 10 * 60_000,
    enabled: true,
    nextAt: 60 * 60_000,
    nextDeadline: 75 * 60_000,
    status: 'healthy',
    conditions: [],
    conditionsTruncated: false,
    runs: [],
    runsTruncated: false,
    manuallyResolved: false,
    occurrences: { reported: 4, missed: 0, pending: 0 },
    ...overrides,
  };
}

it('marks on-time, grace overrun and overdue states on the plan-vs-actual track', () => {
  setLocale('en');
  const hb = makeHeartbeat();

  const { rerender, container } = render(<HeartbeatPlanTrack heartbeat={hb} now={30 * 60_000} />);
  expect(container.querySelector('[data-track-state="on-time"]')).toBeTruthy();
  expect(screen.getByText('On schedule')).toBeTruthy();

  rerender(<HeartbeatPlanTrack heartbeat={hb} now={65 * 60_000} />);
  expect(container.querySelector('[data-track-state="grace"]')).toBeTruthy();
  expect(screen.getByText('In grace window')).toBeTruthy();

  rerender(<HeartbeatPlanTrack heartbeat={hb} now={80 * 60_000} />);
  expect(container.querySelector('[data-track-state="overdue"]')).toBeTruthy();
  expect(screen.getByText('Past deadline')).toBeTruthy();
});

it('renders active run progress against its deadline', () => {
  setLocale('en');
  render(
    <HeartbeatRunTrack
      run={{ id: 'run-42', startedAt: 100_000, deadline: 400_000 }}
      now={220_000}
    />,
  );
  expect(screen.getByText('run-42')).toBeTruthy();
  expect(screen.getByText('3 min left')).toBeTruthy();
});

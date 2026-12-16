// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AlertDecision } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { DecisionFunnel, type DecisionOutcome } from './decision-funnel';

const decision = (
  id: number,
  outcome: DecisionOutcome,
  serviceName: string,
  extra: Partial<AlertDecision> = {},
): AlertDecision => ({
  id,
  eventType: 'service.down',
  serviceName,
  severity: 'critical',
  monitorId: id,
  groupId: null,
  ruleId: null,
  silenceId: null,
  openingDecisionId: null,
  outcome,
  createdAt: 1_700_000_000_000 + id * 1000,
  ...extra,
});

const sample: AlertDecision[] = [
  decision(1, 'routed', 'NAS', { ruleId: 10 }),
  decision(2, 'suppressed', 'Media', { severity: 'warning', silenceId: 4 }),
  decision(3, 'discarded', 'Wiki', {
    eventType: 'service.degraded',
    severity: 'warning',
    ruleId: 12,
  }),
  decision(4, 'routed', 'Git'),
];

beforeEach(() => setLocale('en'));
afterEach(cleanup);

it('renders nothing when there are no loaded decisions', () => {
  const { container } = render(
    <DecisionFunnel
      items={[]}
      selected={null}
      onSelect={vi.fn<(o: DecisionOutcome | null) => void>()}
    />,
  );
  expect(container.firstChild).toBeNull();
});

it('shows exact stage counts and toggles outcome filters on click', () => {
  const onSelect = vi.fn<(outcome: DecisionOutcome | null) => void>();
  const { rerender } = render(
    <DecisionFunnel items={sample} selected={null} onSelect={onSelect} />,
  );

  expect(screen.getByRole('region', { name: 'Decision breakdown' })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Evaluated.*4/ }).getAttribute('aria-pressed')).toBe(
    'true',
  );
  expect(screen.getByRole('button', { name: /Routed.*2.*50%/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Silenced.*1.*25%/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Discarded.*1.*25%/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /No channels.*0.*0%/ })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: /Silenced/ }));
  expect(onSelect).toHaveBeenCalledWith('suppressed');

  rerender(<DecisionFunnel items={sample} selected="suppressed" onSelect={onSelect} />);
  expect(screen.getByRole('button', { name: /Silenced/ }).getAttribute('aria-pressed')).toBe(
    'true',
  );
  fireEvent.click(screen.getByRole('button', { name: /Silenced/ }));
  expect(onSelect).toHaveBeenCalledWith(null);
});

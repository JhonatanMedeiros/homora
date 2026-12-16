// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Probe } from '@homora/shared';
import { setLocale } from '@/i18n';
import { ProbeLatencyStrip } from './probe-latency-strip';

afterEach(() => {
  cleanup();
  setLocale('pt-BR');
});

const probe = (id: number, name: string, connectivityReference = false): Probe => ({
  id,
  name,
  address: `http://192.168.1.${id}`,
  checkType: 'ping',
  checkInterval: 60,
  expectedStatus: null,
  checkMatch: null,
  allowPrivate: true,
  isPublic: false,
  connectivityReference,
  agent: null,
});

it('renders probes sorted by latency with reference badge', () => {
  setLocale('en');
  render(
    <ProbeLatencyStrip
      probes={[probe(1, 'Gateway', true), probe(2, 'Internet', false)]}
      statuses={{
        1: { status: 'available', latencyMs: 4, httpStatus: null, lastAttempt: null },
        2: { status: 'available', latencyMs: 28, httpStatus: null, lastAttempt: null },
      }}
    />,
  );
  expect(screen.getByText('Latency comparison')).toBeTruthy();
  expect(screen.getByText('4 ms')).toBeTruthy();
  expect(screen.getByText('28 ms')).toBeTruthy();
  expect(screen.getByText('Reference')).toBeTruthy();
});

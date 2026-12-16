// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { setLocale } from '@/i18n';
import { TvControls } from './tv-controls';
import { OverviewScreen } from './screens/overview-screen';
import { presetProfile, type TvView } from './profiles/index';

afterEach(() => {
  cleanup();
  setLocale('pt-BR');
});

const baseView = (patch: Partial<TvView> = {}): TvView => ({
  pages: [],
  groups: ['Media', 'Network'],
  monitors: [
    {
      id: 1,
      kind: 'service',
      name: 'Jellyfin',
      group: 'Media',
      groupId: 1,
      pageId: 1,
      pinned: false,
      state: 'down',
      latencyMs: null,
      address: 'https://jellyfin.local',
      description: '',
      error: null,
    },
    {
      id: 2,
      kind: 'service',
      name: 'Pi-hole',
      group: 'Network',
      groupId: 2,
      pageId: 1,
      pinned: false,
      state: 'ok',
      latencyMs: 12,
      address: 'https://pihole.local',
      description: '',
      error: null,
    },
  ],
  counts: { ok: 1, down: 1, degraded: 0, maintenance: 0, unknown: 0 },
  incidents: [],
  maintenance: [],
  stats: null,
  ...patch,
});

it('shows a paused indicator in TV controls only while rotation is paused', () => {
  setLocale('en');
  const noop = vi.fn<() => void>();
  const fullscreen = { supported: false, active: false, toggle: noop };
  const { rerender } = render(
    <TvControls
      ref={createRef()}
      visible
      position="Overview · 1 of 3"
      rotation={{ paused: false, onPrevious: noop, onNext: noop, onTogglePause: noop }}
      fullscreen={fullscreen}
      onHelp={noop}
      onExit={noop}
    />,
  );
  expect(screen.queryByText('Paused')).toBeNull();

  rerender(
    <TvControls
      ref={createRef()}
      visible
      position="Overview · 1 of 3"
      rotation={{ paused: true, onPrevious: noop, onNext: noop, onTogglePause: noop }}
      fullscreen={fullscreen}
      onHelp={noop}
      onExit={noop}
    />,
  );
  expect(screen.getByText('Paused')).toBeTruthy();
});

it('applies semantic health tones to TV overview summary counts and down monitor rows', () => {
  setLocale('en');
  const { container } = render(
    <OverviewScreen
      view={baseView()}
      profile={presetProfile('operations', 'Ops')}
      hosts={[]}
      widgets={[]}
      readings={{}}
      now={Date.now()}
      stale={false}
    />,
  );
  expect(container.innerHTML).toContain('border-destructive/40');
  expect(container.innerHTML).toContain('text-destructive');
  expect(container.innerHTML).toContain('text-success');
  expect(container.innerHTML).toContain('border-l-destructive');
});

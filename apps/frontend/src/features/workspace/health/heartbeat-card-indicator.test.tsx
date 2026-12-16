// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { setLocale } from '@/i18n/index';
import { HeartbeatCardIndicator } from './heartbeat-card-indicator';
import { HeartbeatLinksContext, type HeartbeatLink } from './heartbeat-links-context';

const links: HeartbeatLink[] = [
  { id: 10, serviceId: 1, name: 'Backup', status: 'failing' },
  { id: 11, serviceId: 2, name: 'Other job', status: 'healthy' },
];

afterEach(() => {
  cleanup();
});

it('shows associated heartbeat states separately and links to management', () => {
  setLocale('en');
  render(
    <MemoryRouter>
      <HeartbeatLinksContext.Provider value={links}>
        <HeartbeatCardIndicator serviceId={1} />
      </HeartbeatLinksContext.Provider>
    </MemoryRouter>,
  );
  const list = screen.getByRole('list');
  expect(within(list).getByText('Backup: Needs attention')).toBeTruthy();
  expect(screen.queryByText(/Other job/u)).toBeNull();
  expect(screen.getByRole('link', { name: 'Heartbeats' }).getAttribute('href')).toBe(
    '/manage/heartbeats',
  );
});

// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { InternetStat } from './internet-stat';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('loads behind a skeleton, not a dash', () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>(() => {})),
  );
  render(
    <MemoryRouter>
      <InternetStat />
    </MemoryRouter>,
  );
  expect(screen.getByRole('status').textContent).toBe('Loading...');
  expect(screen.queryByText('—')).toBeNull();
});

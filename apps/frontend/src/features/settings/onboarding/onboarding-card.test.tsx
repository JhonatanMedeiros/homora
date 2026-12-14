// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ONBOARDING_STEPS, type OnboardingState } from '@homora/shared';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { OnboardingCard } from './onboarding-card';

setLocale('en');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const stateWith = (extra: Partial<OnboardingState> = {}, done: string[] = []): OnboardingState => ({
  dismissed: false,
  steps: ONBOARDING_STEPS.map(({ id, level }) => ({
    id,
    level,
    done: done.includes(id),
    skipped: false,
  })),
  ...extra,
});

function serve(initial: OnboardingState) {
  let current = initial;
  const fetch = vi.fn<typeof globalThis.fetch>((_url, init) => {
    if (init?.method === 'PUT') {
      const change = JSON.parse(String(init.body)) as { dismissed?: boolean; skipped?: string[] };
      current = {
        dismissed: change.dismissed ?? current.dismissed,
        steps: current.steps.map((step) => ({
          ...step,
          skipped: change.skipped ? change.skipped.includes(step.id) : step.skipped,
        })),
      };
    }
    return Promise.resolve(new Response(JSON.stringify(current), { status: 200 }));
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

it('shows progress and opens the screen where a step is done', async () => {
  serve(stateWith({}, ['service']));
  const navigate = vi.fn<(path: string) => void>();
  render(<OnboardingCard navigate={navigate} />);
  expect(await screen.findByText('1 of 7 done')).toBeTruthy();
  fireEvent.click(
    screen.getByRole('button', { name: /Open.*Get alerts when something goes down/u }),
  );
  expect(navigate).toHaveBeenCalledWith('/manage/settings/alerts');
});

it('keeps the checklist accessible after the essentials are complete', async () => {
  serve(stateWith({}, ['service', 'checked']));
  render(<OnboardingCard navigate={vi.fn<(path: string) => void>()} />);
  await screen.findByText('2 of 7 done');
  const toggle = await screen.findByRole('button', { name: /^Getting started/ });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(toggle);
  expect(screen.getAllByRole('button', { name: 'I don’t use this' })).toHaveLength(3);
});

it('lets only optional steps be skipped, and undone', async () => {
  serve(stateWith());
  render(<OnboardingCard navigate={vi.fn<(path: string) => void>()} />);
  await screen.findByText('0 of 7 done');
  expect(screen.getAllByRole('button', { name: 'I don’t use this' })).toHaveLength(3);
  fireEvent.click(screen.getAllByRole('button', { name: 'I don’t use this' })[0]!);
  expect(await screen.findByText('1 of 7 done')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findByText('0 of 7 done')).toBeTruthy();
});

it('disappears when hidden', async () => {
  serve(stateWith());
  render(<OnboardingCard navigate={vi.fn<(path: string) => void>()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Hide Getting started' }));
  await waitFor(() => expect(screen.queryByText('Getting started')).toBeNull());
});

it('is not shown once every step is done', async () => {
  const fetch = serve(
    stateWith(
      {},
      ONBOARDING_STEPS.map((step) => step.id),
    ),
  );
  render(<OnboardingCard navigate={vi.fn<(path: string) => void>()} />);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(screen.queryByText('Getting started')).toBeNull();
});

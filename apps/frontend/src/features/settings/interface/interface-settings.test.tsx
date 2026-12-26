// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeToggle } from '@/components/theme-toggle';
import { HomeViewSettings } from '../pages/home-settings';
import { DateTimeSettingsGroup } from './date-time-settings-group';
import { TopBarSettings } from './top-bar-settings';
import { ThemeModeSettings } from './theme-mode-settings';
import { formatDateTime, setLocale } from '@/i18n/index';
import { readDatePreferences, setDatePreference } from '@/lib/date-preferences';
import { chooseSelectOption } from '@/test-select';

beforeEach(() => {
  setLocale('en');
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('[]')),
  );
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it('keeps the clock options hidden until the top bar is on', () => {
  render(<TopBarSettings />);
  expect(screen.queryByLabelText('Show seconds')).toBeNull();
  fireEvent.click(screen.getByRole('switch', { name: /Show the top bar/ }));
  expect(localStorage.getItem('homora-top-bar')).toBe('on');
  expect(screen.getByRole('switch', { name: 'Show seconds' })).toBeTruthy();
  expect(screen.getByLabelText('Clock time zone')).toBeTruthy();
});

it(
  'saves the clock seconds and its own time zone in this browser',
  { timeout: 20_000 },
  async () => {
    localStorage.setItem('homora-top-bar', 'on');
    render(<TopBarSettings />);
    fireEvent.click(screen.getByRole('switch', { name: 'Show seconds' }));
    await chooseSelectOption('Clock time zone', 'UTC');
    expect(localStorage.getItem('homora-clock-seconds')).toBe('on');
    expect(localStorage.getItem('homora-clock-timezone')).toBe('UTC');
    expect(localStorage.getItem('homora-time-zone')).toBeNull();
  },
);

it(
  'applies the date order, hour format and time zone to every date',
  { timeout: 20_000 },
  async () => {
    render(<DateTimeSettingsGroup />);
    for (const [label, option, id] of [
      ['Date order', '2026-12-31', 'ui-date-order'],
      ['Hour format', '24 h', 'ui-hour-format'],
      ['Time zone', 'Asia/Tokyo', 'ui-time-zone'],
    ] as const) {
      await chooseSelectOption(label, option);
      // The focus returns to the field that changed once the screens have redrawn.
      await waitFor(() => expect(document.activeElement?.id).toBe(id));
    }
    expect(formatDateTime(Date.UTC(2026, 11, 23, 17, 5))).toBe('2026-12-24, 02:05');
  },
);

it('ignores a stored preference it does not recognize', () => {
  localStorage.setItem('homora-time-zone', 'Mars/Olympus');
  localStorage.setItem('homora-date-order', 'sideways');
  expect(readDatePreferences()).toEqual({ dateOrder: 'auto', hourFormat: 'auto', timeZone: '' });
});

it('saves the home layout and only allows descriptions in cards', () => {
  render(<HomeViewSettings />);
  const descriptions = screen.getByRole('switch', { name: 'Descriptions' });
  expect(descriptions.hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByRole('radio', { name: 'Cards' }));
  expect(localStorage.getItem('homora-density')).toBe('cards');
  expect(descriptions.hasAttribute('disabled')).toBe(false);
});

it('turns the single-key shortcuts off and on, on by default', () => {
  render(<TopBarSettings />);
  const toggle = screen.getByRole('switch', { name: 'Keyboard shortcuts' });
  expect(toggle.getAttribute('aria-checked')).toBe('true');
  fireEvent.click(toggle);
  expect(localStorage.getItem('homora-shortcuts')).toBe('off');
  expect(screen.getByText(/Ctrl\/Cmd\+K always works/)).toBeTruthy();
});

it('keeps web search off by default and warns that the text goes to a third party', async () => {
  render(<TopBarSettings />);
  const toggle = screen.getByRole('switch', { name: 'Web search' });
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  expect(
    screen.getByText(/only the text you typed goes to the search engine, a third party/),
  ).toBeTruthy();
  expect(screen.queryByLabelText('Search engine')).toBeNull();
  fireEvent.click(toggle);
  expect(localStorage.getItem('homora-web-search')).toBe('on');
  await chooseSelectOption('Search engine', 'Brave');
  expect(localStorage.getItem('homora-web-search-engine')).toBe('brave');
});

it('validates the custom search URL before saving it', () => {
  localStorage.setItem('homora-web-search', 'on');
  localStorage.setItem('homora-web-search-engine', 'custom');
  render(<TopBarSettings />);
  const field = screen.getByLabelText('Custom search URL');
  fireEvent.change(field, { target: { value: 'https://example.com/?q=' } });
  expect(screen.getByText('The URL must contain %s where the search text goes.')).toBeTruthy();
  fireEvent.change(field, { target: { value: 'javascript:alert(%s)' } });
  expect(screen.getByText('Only https: URLs are allowed.')).toBeTruthy();
  expect(localStorage.getItem('homora-web-search-url')).toBeNull();
  fireEvent.change(field, { target: { value: 'https://example.com/?q=%s' } });
  expect(localStorage.getItem('homora-web-search-url')).toBe('https://example.com/?q=%s');
  expect(screen.queryByText('Only https: URLs are allowed.')).toBeNull();
});

it('enables AI shortcuts separately and stores the preferred service', async () => {
  render(<TopBarSettings />);
  const toggle = screen.getByRole('switch', { name: 'Ask an AI' });
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(toggle);
  expect(localStorage.getItem('homora-ai-search')).toBe('on');
  await chooseSelectOption('Preferred AI service', 'Claude');
  expect(localStorage.getItem('homora-ai-search-destination')).toBe('claude');
});

it('chooses the theme switching times in the chosen hour format', { timeout: 20_000 }, async () => {
  localStorage.setItem('homora-theme', 'schedule');
  localStorage.setItem('homora-clock-hours', '24h');
  render(<ThemeModeSettings />);
  await chooseSelectOption('Dark from: hour', '21');
  // The closing menu returns the focus first, or it would dismiss the next one.
  const hour = screen.getByRole('combobox', { name: 'Dark from: hour' });
  await waitFor(() => expect(document.activeElement).toBe(hour));
  await chooseSelectOption('Dark from: minute', '45');
  expect(hour.textContent).toBe('21');
  expect(Object.values(localStorage).join()).toContain('"dark":"21:45"');
});

it('shows when a scheduled theme override ends and clears it from the shortcut', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 24, 14) });
  localStorage.setItem('homora-theme', 'schedule');
  setDatePreference('hourFormat', '24h');
  setDatePreference('timeZone', 'Asia/Tokyo');
  const root = document.documentElement;
  const previous = root.dataset.theme;
  const wasDark = root.classList.contains('dark');
  root.dataset.theme = 'light';
  root.classList.remove('dark');

  try {
    render(
      <>
        <ThemeToggle />
        <ThemeModeSettings />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Use dark until 19:00' }));
    expect(root.dataset.theme).toBe('dark');
    expect(screen.getByText('Dark theme until 19:00')).toBeTruthy();
    expect(localStorage.getItem('homora-theme')).toBe('schedule');

    fireEvent.click(screen.getByRole('button', { name: 'Resume scheduled theme' }));
    expect(root.dataset.theme).toBe('light');
    expect(screen.queryByText('Dark theme until 19:00')).toBeNull();
    expect(screen.getByRole('button', { name: 'Use dark until 19:00' })).toBeTruthy();
  } finally {
    cleanup();
    if (previous === undefined) delete root.dataset.theme;
    else root.dataset.theme = previous;
    root.classList.toggle('dark', wasDark);
    root.style.removeProperty('color-scheme');
    vi.useRealTimers();
  }
});

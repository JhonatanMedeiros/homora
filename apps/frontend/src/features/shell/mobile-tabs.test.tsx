// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { MobileTabs } from './mobile-tabs';

afterEach(cleanup);

it('gives the focus back to More when the sheet is dismissed', async () => {
  setLocale('en');
  render(<MobileTabs active="home" pending={0} onNavigate={() => {}} onNewService={() => {}} />);
  const more = screen.getByRole('button', { name: 'More' });
  more.focus();
  fireEvent.click(more);
  expect(await screen.findByRole('dialog')).toBeTruthy();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() => expect(document.activeElement).toBe(more));
});

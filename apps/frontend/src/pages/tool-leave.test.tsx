// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { requestToolLogout, useShellNavigation } from './use-shell-navigation';
import {
  currentToolDraft,
  discardToolSession,
  replaceToolFields,
} from '@/features/workspace/toolbox/tool-session';

afterEach(() => {
  cleanup();
  discardToolSession();
  vi.unstubAllGlobals();
});

function Harness() {
  const { navigate } = useShellNavigation();
  const back = useNavigate();
  const location = useLocation();
  return (
    <>
      <p>{location.pathname}</p>
      <button type="button" onClick={() => navigate('/services')}>
        Services
      </button>
      <Link to="/account">Account</Link>
      <button
        type="button"
        onClick={() => {
          void back(-1);
        }}
      >
        Back
      </button>
      <button type="button" onClick={() => replaceToolFields('cidr', { value: 'sentinel-cidr' })}>
        Edit
      </button>
    </>
  );
}

function renderHarness(path = '/tools/cidr') {
  window.history.replaceState(null, '', path);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={<Harness />} />
      </Routes>
    </MemoryRouter>,
  );
}

it('cancels navigation away from an edit and discards it when the person confirms', () => {
  renderHarness();
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  vi.stubGlobal('confirm', () => false);
  fireEvent.click(screen.getByRole('button', { name: 'Services' }));
  expect(screen.getByText('/tools/cidr')).toBeTruthy();
  expect(currentToolDraft()?.fields.value).toBe('sentinel-cidr');

  vi.stubGlobal('confirm', () => true);
  fireEvent.click(screen.getByRole('link', { name: 'Account' }));
  expect(screen.getByText('/account')).toBeTruthy();
  expect(currentToolDraft()).toBeNull();
});

it('refuses sign-out while a tool edit is kept', () => {
  replaceToolFields('json', { source: 'sentinel-json' });
  const logout = vi.fn<() => void>();
  vi.stubGlobal('confirm', () => false);
  requestToolLogout(logout);
  expect(logout).not.toHaveBeenCalled();
  expect(currentToolDraft()?.fields.source).toBe('sentinel-json');
  vi.stubGlobal('confirm', () => true);
  requestToolLogout(logout);
  expect(logout).toHaveBeenCalledOnce();
});

it('puts the previous page back when Back is cancelled', () => {
  renderHarness('/tools/cidr');
  fireEvent.click(screen.getByRole('button', { name: 'Services' }));
  expect(screen.getByText('/services')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  vi.stubGlobal('confirm', () => false);
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('/services')).toBeTruthy();
  expect(currentToolDraft()?.fields.value).toBe('sentinel-cidr');
});

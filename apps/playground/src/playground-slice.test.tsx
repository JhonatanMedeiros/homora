// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { setLocale } from '@/i18n';
import { configureApiClient, resetApiClient } from '@/lib/api-client';
import {
  clearPrefixedStorage,
  readStorage,
  resetMemoryStorage,
  writeStorage,
} from '@/lib/app-storage';
import { faviconUrl } from '@/lib/icons';
import { registerPlaygroundRuntime } from '@/lib/runtime-mode';
import { ServiceIcon } from '@/components/service-icon';
import { resetAppearanceStore } from '@/features/settings/appearance/use-appearance';
import { resetCustomCssStore } from '@/features/settings/custom-css/use-custom-css';
import { createPlaygroundTransport } from './engine/router';
import { PlaygroundStore } from './engine/store';
import { PLAYGROUND_STORAGE_PREFIX } from './engine/persistence';
import { PlaygroundApp } from './playground-app';

describe('playground vertical slice (Summary + Services + isolation)', () => {
  beforeEach(() => {
    setLocale('en');
    resetAppearanceStore();
    resetCustomCssStore();
    resetMemoryStorage();
  });

  afterEach(() => {
    cleanup();
    resetApiClient();
    registerPlaygroundRuntime(null);
    clearPrefixedStorage(PLAYGROUND_STORAGE_PREFIX);
    resetMemoryStorage();
    resetAppearanceStore();
    resetCustomCssStore();
  });

  it('renders Summary and Services from the local transport and opens simulated details on service click', async () => {
    const store = new PlaygroundStore();
    configureApiClient({ fetch: createPlaygroundTransport(store) });

    render(<PlaygroundApp />);

    // Real Summary renders populated Home Starter pinned services without auth or global fetch.
    await waitFor(() => {
      expect(screen.getAllByText('Home Assistant').length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole('button', { name: /sign in/i })).toBeNull();
    // Nothing simulates the inventory API, so there is no way into a screen that could only fail.
    expect(screen.queryByRole('button', { name: /^Inventory$/i })).toBeNull();

    // Navigate to Services view inside MemoryRouter (address bar never leaves '/').
    const servicesTab = screen.getAllByRole('button', { name: /^Services$/i })[0]!;
    fireEvent.click(servicesTab);

    await waitFor(() => {
      expect(screen.getByText('Paperless-ngx')).toBeTruthy();
      expect(screen.getAllByText('Jellyfin').length).toBeGreaterThan(0);
    });
    expect(window.location.pathname).toBe('/');

    // Clicking a service card opens simulated service details instead of an external launch.
    const jellyfinLink = screen.getAllByRole('link', { name: /Jellyfin/i })[0]!;
    fireEvent.click(jellyfinLink);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /Jellyfin/i })).toBeTruthy();
    });
  });

  it('blocks remote image icons, remote favicons and isolates storage from installed Homora keys', () => {
    window.localStorage.setItem('homora-theme', 'light');
    registerPlaygroundRuntime({
      storagePrefix: PLAYGROUND_STORAGE_PREFIX,
      openService: () => {},
    });

    expect(faviconUrl('https://media.home.example')).toBeNull();

    const { container } = render(
      <ServiceIcon icon="https://evil.example/tracker.png" name="Media" />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('M');

    writeStorage('homora-theme', 'dark');
    expect(readStorage('homora-theme')).toBe('dark');
    expect(window.localStorage.getItem('homora-theme')).toBe('light');
  });
});

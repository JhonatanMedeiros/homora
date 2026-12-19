// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { setLocale } from '@/i18n';
import { configureApiClient, resetApiClient } from '@/lib/api-client';
import { clearPrefixedStorage, resetMemoryStorage } from '@/lib/app-storage';
import { registerPlaygroundRuntime } from '@/lib/runtime-mode';
import { resetAppearanceStore } from '@/features/settings/appearance/use-appearance';
import { resetCustomCssStore } from '@/features/settings/custom-css/use-custom-css';
import { PlaygroundController } from '../engine/controller';
import { createPlaygroundTransport } from '../engine/router';
import { PLAYGROUND_STORAGE_PREFIX } from '../engine/persistence';
import { PlaygroundApp } from '../playground-app';
import { canonicalPlaygroundUrl, installGuideUrl } from './links';

describe('playground entry bar, scenario switching, guided tour and sharing', () => {
  let controller: PlaygroundController;

  beforeEach(() => {
    setLocale('en');
    resetAppearanceStore();
    resetCustomCssStore();
    resetMemoryStorage();
    window.localStorage.clear();
    controller = new PlaygroundController(undefined, { enablePersistence: false });
    configureApiClient({ fetch: createPlaygroundTransport(controller.store) });
  });

  afterEach(() => {
    cleanup();
    controller.dispose();
    resetApiClient();
    registerPlaygroundRuntime(null);
    clearPrefixedStorage(PLAYGROUND_STORAGE_PREFIX);
    resetMemoryStorage();
    resetAppearanceStore();
    resetCustomCssStore();
  });

  it('starts immediately on Home Starter without a blocking modal, switches scenarios, and runs the skippable/restartable tour without resetting edits', async () => {
    render(<PlaygroundApp controller={controller} />);

    // Immediate entry on Home Starter with visible simulation label and localized Install link.
    await waitFor(() => {
      expect(screen.getAllByText('Home Assistant').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('Simulated Playground')).toBeTruthy();
    const installLink = screen.getByRole('link', { name: /Install Homora/i });
    expect(installLink.getAttribute('href')).toBe(installGuideUrl('en'));

    // Edit a service name in Home Starter, then run & skip tour -> edit must remain intact!
    controller.store.mutate((state) => {
      state.services[0]!.name = 'My Edited Hub';
    });

    fireEvent.click(screen.getByRole('button', { name: /^Tour$/i }));
    expect(screen.getByRole('heading', { name: /1\. Organize your dashboard/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(screen.getByRole('heading', { name: /2\. Simulate an outage/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Skip tour/i }));
    expect(screen.queryByRole('heading', { name: /2\. Simulate an outage/i })).toBeNull();
    expect(controller.store.getState().services[0]?.name).toBe('My Edited Hub');

    // Tour can be restarted cleanly after dismissal.
    fireEvent.click(screen.getByRole('button', { name: /Restart tour/i }));
    expect(screen.getByRole('heading', { name: /1\. Organize your dashboard/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Skip tour/i }));

    // Open scenario switcher, verify preview descriptions/tasks, and switch to Empty Dashboard.
    fireEvent.click(screen.getByRole('button', { name: /Home Starter/i }));
    expect(screen.getByText(/Choose a fictional homelab baseline/i)).toBeTruthy();
    expect(screen.getByText(/Create your own page, group, and fictional service/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Empty Dashboard/i }));
    await waitFor(() => {
      expect(controller.getSnapshot().scenarioId).toBe('empty-dashboard');
    });

    // Running tour on Empty Dashboard adapts cleanly when target services are absent.
    fireEvent.click(screen.getByRole('button', { name: /Restart tour/i }));
    expect(screen.getByText(/already modified or removed the suggested target/i)).toBeTruthy();
  });

  it('computes canonical homepage URL without query/hash state and localizes the install guide link', () => {
    expect(
      canonicalPlaygroundUrl({
        origin: 'https://demo.example',
        pathname: '/homora-playground/',
      }),
    ).toBe('https://demo.example/homora-playground/');
    expect(installGuideUrl('en')).toBe('https://homora-dash.vercel.app/user-guide/getting-started');
    expect(installGuideUrl('pt-BR')).toBe(
      'https://homora-dash.vercel.app/pt-BR/user-guide/getting-started',
    );
  });
});

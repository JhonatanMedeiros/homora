// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { services } from '@homora/contracts';
import { ApiError, createApiClient } from '@homora/contracts/client';
import { setLocale } from '@/i18n';
import { configureApiClient, resetApiClient } from '@/lib/api-client';
import { clearPrefixedStorage, resetMemoryStorage } from '@/lib/app-storage';
import { registerPlaygroundRuntime } from '@/lib/runtime-mode';
import { resetAppearanceStore } from '@/features/settings/appearance/use-appearance';
import { resetCustomCssStore } from '@/features/settings/custom-css/use-custom-css';
import { PlaygroundController } from './controller';
import { PERSISTENCE_KEY, PLAYGROUND_STORAGE_PREFIX } from './persistence';
import { createPlaygroundTransport } from './router';
import { PlaygroundApp } from '../playground-app';

describe('playground security, hostile input and corrupted storage recovery', () => {
  beforeEach(() => {
    setLocale('en');
    window.localStorage.clear();
    resetMemoryStorage();
    resetAppearanceStore();
    resetCustomCssStore();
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

  it('rejects javascript: and credentialed URLs and renders hostile fixture text safely without executing HTML', async () => {
    const controller = new PlaygroundController(undefined, { enablePersistence: false });
    const transport = createPlaygroundTransport(controller.store);
    configureApiClient({ fetch: transport });
    const client = createApiClient({ fetch: transport });

    // Reject javascript: URLs and embedded credentials.
    await expect(
      client.request(services.create, {
        body: {
          name: 'Bad Scheme',
          url: 'javascript:alert(1)',
          category: 'Core',
          description: 'hostile',
        },
      }),
    ).rejects.toMatchObject({ status: 400 } satisfies Partial<ApiError>);

    await expect(
      client.request(services.create, {
        body: {
          name: 'Cred URL',
          url: 'https://user:pass@secret.example',
          category: 'Core',
          description: 'hostile',
        },
      }),
    ).rejects.toMatchObject({ status: 400 } satisfies Partial<ApiError>);

    // Hostile text in service name & description renders escaped as text, never raw HTML.
    const xssPayload = '<img src=x onerror="window.xssMarker=1">';
    await client.request(services.create, {
      body: {
        name: xssPayload,
        url: 'https://safe.lab.example',
        category: 'Core',
        description: '<script>window.xssMarker=2</script>',
        icon: 'https://attacker.example/track.png',
      },
    });

    const { container } = render(
      <PlaygroundApp controller={controller} initialEntries={['/services']} />,
    );
    await waitFor(() => {
      expect(screen.getByText(xssPayload)).toBeTruthy();
    });
    expect((window as unknown as Record<string, unknown>).xssMarker).toBeUndefined();
    expect(container.querySelector('img[src*="attacker.example"]')).toBeNull();
    controller.dispose();
  });

  it('recovers cleanly from hostile/wrong-version browser storage without crashing', () => {
    window.localStorage.setItem(
      PERSISTENCE_KEY,
      JSON.stringify({
        version: 999,
        activeScenario: 'not-a-scenario',
        scenarios: { __proto__: { polluted: true } },
      }),
    );

    const controller = new PlaygroundController();
    expect(controller.getSnapshot().scenarioId).toBe('home-starter');
    expect(controller.getSnapshot().storageWarning).toBe('corrupted');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    controller.dispose();
  });
});

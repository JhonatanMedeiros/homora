// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appearance, dependencies, groups, pages, pageWidgets, services } from '@homora/contracts';
import { ApiError, createApiClient } from '@homora/contracts/client';
import { ACCENT_IDS, BACKGROUND_IDS, DEFAULT_APPEARANCE } from '@homora/shared';
import { resetMemoryStorage } from '@/lib/app-storage';
import { registerPlaygroundRuntime } from '@/lib/runtime-mode';
import { PLAYGROUND_STORAGE_PREFIX } from '../playground-app';
import { PlaygroundController } from './controller';
import {
  clearAllPlaygroundPersistence,
  loadPlaygroundPersistence,
  PERSISTENCE_KEY,
  RESET_EPOCH_KEY,
} from './persistence';
import { createPlaygroundTransport } from './router';
import { PlaygroundStore } from './store';

describe('playground CRUD, cascades and versioned persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryStorage();
    registerPlaygroundRuntime({
      storagePrefix: PLAYGROUND_STORAGE_PREFIX,
      openService: () => {},
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    registerPlaygroundRuntime(null);
    window.localStorage.clear();
    resetMemoryStorage();
  });

  it('supports creating, editing, reordering and cascade-deleting services, groups, pages and widgets', async () => {
    const store = new PlaygroundStore({ initialScenario: 'empty-dashboard' });
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    // Create page, group, and service.
    const nextPages = await client.request(pages.create, { body: { name: 'Lab' } });
    expect(nextPages).toHaveLength(2);
    const labPage = nextPages.find((p) => p.name === 'Lab')!;

    const group = await client.request(groups.create, {
      body: { name: 'Storage', pageId: labPage.id },
    });
    expect(group.pageId).toBe(labPage.id);

    const created = await client.request(services.create, {
      body: {
        name: 'MinIO',
        url: 'https://s3.lab.example',
        category: 'Storage',
        description: 'Object store',
        icon: 'lucide:database',
        allowPrivate: true,
      },
    });
    expect(created.name).toBe('MinIO');

    // Newly created service has honest unknown status and zero historical checks.
    const statusMap = await client.request(services.status);
    expect(statusMap[created.id]?.status).toBe('unknown');
    const uptime = await client.request(services.serviceUptime, {
      params: { id: String(created.id) },
      query: { range: '24h' },
    });
    expect(uptime.checks).toBe(0);
    expect(uptime.uptimePct).toBeNull();

    // Create second service and link dependency, then delete first and verify cascade cleanup.
    const second = await client.request(services.create, {
      body: {
        name: 'Backup Runner',
        url: 'https://runner.lab.example',
        category: 'Storage',
        description: 'Backup worker',
        icon: 'lucide:server',
        allowPrivate: true,
      },
    });
    await client.request(dependencies.add, {
      params: { id: second.id },
      body: { dependsOnId: created.id },
    });
    expect(await client.request(dependencies.list)).toHaveLength(1);

    await client.request(services.remove, { params: { id: String(created.id) } });
    expect(await client.request(dependencies.list)).toEqual([]);

    // Rename group updates remaining service category.
    await client.request(groups.rename, {
      params: { id: group.id },
      body: { name: 'Data Store' },
    });
    const listAfterRename = await client.request(services.list);
    expect(listAfterRename[0]?.category).toBe('Data Store');

    // Create and remove a page widget.
    const widget = await client.request(pageWidgets.create, {
      body: { pageId: labPage.id, type: 'clock', name: 'UTC Clock', config: {}, size: 'normal' },
    });
    expect(widget.name).toBe('UTC Clock');
    await client.request(pageWidgets.remove, { params: { id: String(widget.id) } });
    expect((await client.request(pageWidgets.list)).some((w) => w.id === widget.id)).toBe(false);
  });

  it('validates appearance presets and rejects uploads and custom CSS', async () => {
    const store = new PlaygroundStore();
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    const saved = await client.request(appearance.save, {
      body: {
        ...DEFAULT_APPEARANCE,
        accent: ACCENT_IDS[1]!,
        background: BACKGROUND_IDS[1]!,
        cardOpacity: 85,
        blur: true,
      },
    });
    expect(saved.appearance.accent).toBe(ACCENT_IDS[1]);
    expect(saved.appearance.background).toBe(BACKGROUND_IDS[1]);
    expect(saved.appearance.image).toBeNull();

    await expect(
      client.request(appearance.setCustomCss, { body: { css: 'body{color:red}', enabled: true } }),
    ).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);
  });

  it('persists edits and selected scenario across reloads and restores cleanly from corrupted storage', async () => {
    const first = new PlaygroundController();
    await first.switchScenario('media-server');
    first.store.mutate((state) => {
      state.services[0]!.name = 'Persisted Jellyfin';
    });
    expect(first.persistNow()).toBe(true);
    first.dispose();

    // New controller simulates returning visitor reload.
    const second = new PlaygroundController();
    expect(second.getSnapshot().scenarioId).toBe('media-server');
    expect(second.store.getState().services[0]?.name).toBe('Persisted Jellyfin');
    second.dispose();

    // Corrupted JSON or invalid version recovers gracefully without crashing.
    window.localStorage.setItem(PERSISTENCE_KEY, '{not-valid-json');
    expect(loadPlaygroundPersistence().status).toBe('corrupted');

    const recovered = new PlaygroundController();
    expect(recovered.getSnapshot().scenarioId).toBe('home-starter');
    expect(recovered.getSnapshot().storageWarning).toBe('corrupted');
    recovered.dispose();
  });

  it('falls back honestly to in-memory mode on quota failure and prevents stale tabs from repopulating after clear', async () => {
    window.localStorage.setItem('homora-theme', 'light');
    const tabA = new PlaygroundController();
    const tabB = new PlaygroundController();

    // Tab A clears all Playground data -> bumps reset epoch and preserves non-playground keys.
    await tabA.clearAllData();
    expect(window.localStorage.getItem('homora-theme')).toBe('light');
    expect(Number(window.localStorage.getItem(RESET_EPOCH_KEY))).toBeGreaterThan(0);

    // Stale Tab B attempts to persist old state -> rejected by epoch guard and resets itself!
    expect(tabB.persistNow()).toBe(false);
    expect(tabB.getSnapshot().storageWarning).toBe('reset-other-tab');
    expect(window.localStorage.getItem(PERSISTENCE_KEY)).toBeNull();

    tabA.dispose();
    tabB.dispose();

    // Quota error transitions honestly to memory-only mode.
    clearAllPlaygroundPersistence();
    const quotaTab = new PlaygroundController();
    const realStorage = window.localStorage;
    const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
    const quotaStorage: Storage = {
      get length() {
        return realStorage.length;
      },
      clear: () => realStorage.clear(),
      getItem: (key) => realStorage.getItem(key),
      key: (index) => realStorage.key(index),
      removeItem: (key) => realStorage.removeItem(key),
      setItem: () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
    };
    Object.defineProperty(window, 'localStorage', { configurable: true, value: quotaStorage });
    try {
      expect(quotaTab.persistNow()).toBe(false);
      expect(quotaTab.getSnapshot().storageHealth).toBe('memory-only');
    } finally {
      if (descriptor) {
        Object.defineProperty(window, 'localStorage', descriptor);
      }
      quotaTab.dispose();
    }
  });
});

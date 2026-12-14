import { describe, expect, it } from 'vitest';
import {
  account,
  appearance,
  groups,
  health,
  integrations,
  monitoring,
  onboarding,
  pages,
  pageWidgets,
  services,
  widgetSources,
} from '@homora/contracts';
import { ApiError, createApiClient } from '@homora/contracts/client';
import { createPlaygroundTransport } from './router';
import { PlaygroundStore } from './store';

describe('playground local transport and contract parsing', () => {
  it('parses all core Summary and Services routes through real route contracts without global fetch', async () => {
    const store = new PlaygroundStore();
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    const healthRes = await client.request(health);
    const profileRes = await client.request(account.profile);
    const appearanceRes = await client.request(appearance.read);
    const onboardingRes = await client.request(onboarding.read);
    const pagesRes = await client.request(pages.list);
    const groupsRes = await client.request(groups.list);
    const servicesRes = await client.request(services.list);
    const statusRes = await client.request(services.status);
    const uptimeRes = await client.request(services.uptime, { query: { range: '24h' } });
    const overviewRes = await client.request(monitoring.statusOverview);
    const widgetsRes = await client.request(pageWidgets.list);
    const catalogRes = await client.request(integrations.catalog);
    const summaryWidgetRes = await client.request(widgetSources.monitoring.summary, { query: {} });

    expect(healthRes.status).toBe('ok');
    expect(profileRes.email).toBe('alex@homelab.example');
    expect(appearanceRes.appearance.background).toBe('flat');
    expect(onboardingRes.dismissed).toBe(true);
    expect(pagesRes).toHaveLength(1);
    expect(groupsRes.map((g) => g.name)).toEqual(['Core', 'Media']);
    expect(servicesRes.length).toBe(6);
    expect(Object.keys(statusRes)).toHaveLength(6);
    expect(Object.keys(uptimeRes)).toHaveLength(6);
    expect(overviewRes.sla.actualPct).not.toBeNull();
    expect(widgetsRes.length).toBeGreaterThan(0);
    expect(catalogRes.length).toBeGreaterThan(0);
    expect(summaryWidgetRes.counts.ok + summaryWidgetRes.counts.degraded).toBe(6);

    // Every fixture URL must stay within reserved .example / RFC 5737 documentation space.
    for (const service of servicesRes) {
      expect(service.url).toMatch(/\.example\b|192\.0\.2\.|198\.51\.100\.|203\.0\.113\./);
    }
  });

  it('returns a local unsupported response for unknown routes and never falls back to global fetch', async () => {
    const store = new PlaygroundStore();
    const transport = createPlaygroundTransport(store);

    const unknownApi = await transport('/api/not-a-real-route');
    expect(unknownApi.status).toBe(501);
    const body = (await unknownApi.json()) as { code: string };
    expect(body.code).toBe('playground-unsupported');

    const crossOrigin = await transport('https://example.org/api/services');
    expect(crossOrigin.status).toBe(501);

    const client = createApiClient({ fetch: transport });
    await expect(
      client.request(account.setPassword, {
        body: { currentPassword: 'old', newPassword: 'new-password-123' },
      }),
    ).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);
  });

  it('honors AbortSignal cancellation cleanly', async () => {
    const store = new PlaygroundStore();
    const transport = createPlaygroundTransport(store);
    const controller = new AbortController();
    controller.abort();

    await expect(transport('/api/services', { signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});

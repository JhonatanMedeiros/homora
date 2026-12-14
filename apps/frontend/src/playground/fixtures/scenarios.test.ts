import { describe, expect, it } from 'vitest';
import {
  agents,
  capacity,
  groups,
  heartbeatRoutes,
  integrations,
  maintenance,
  monitoring,
  pages,
  pageWidgets,
  probes,
  proposals,
  services,
} from '@homora/contracts';
import { createApiClient } from '@homora/contracts/client';
import { createPlaygroundTransport } from '../engine/router';
import { PlaygroundStore } from '../engine/store';
import { SCENARIO_IDS } from '../types';
import { SCENARIO_CATALOG } from './registry';

describe('six deterministic playground scenarios', () => {
  it('all six scenarios build deterministically, parse through real contracts, and use reserved addresses only', async () => {
    const store = new PlaygroundStore();
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    const seenServiceIds = new Set<number>();
    const seenGroupIds = new Set<number>();
    const seenPageIds = new Set<number>();

    expect(SCENARIO_CATALOG.map((item) => item.id)).toEqual([...SCENARIO_IDS]);

    for (const scenarioId of SCENARIO_IDS) {
      store.switchScenario(scenarioId);

      const pageList = await client.request(pages.list);
      const groupList = await client.request(groups.list);
      const serviceList = await client.request(services.list);
      const statusMap = await client.request(services.status);
      const uptimeMap = await client.request(services.uptime, { query: { range: '24h' } });
      const overview = await client.request(monitoring.statusOverview);
      const maintRes = await client.request(maintenance.list);
      const probeList = await client.request(probes.list);
      const hbList = await client.request(heartbeatRoutes.list);
      const connList = await client.request(integrations.connections);
      const widgetList = await client.request(pageWidgets.list);
      const agentList = await client.request(agents.list);
      const proposalList = await client.request(proposals.list);
      const capRes = await client.request(capacity.list);

      expect(pageList.length).toBeGreaterThanOrEqual(1);
      expect(Object.keys(statusMap)).toHaveLength(serviceList.length);
      expect(Object.keys(uptimeMap)).toHaveLength(serviceList.length);
      expect(overview.generatedAt).toBeTruthy();
      expect(Array.isArray(maintRes.windows)).toBe(true);
      expect(Array.isArray(probeList)).toBe(true);
      expect(Array.isArray(hbList)).toBe(true);
      expect(Array.isArray(connList)).toBe(true);
      expect(Array.isArray(widgetList)).toBe(true);
      expect(Array.isArray(agentList)).toBe(true);
      expect(Array.isArray(proposalList)).toBe(true);
      expect(Array.isArray(capRes.series)).toBe(true);

      // Non-overlapping IDs across all 6 scenarios.
      for (const p of pageList) {
        expect(seenPageIds.has(p.id)).toBe(false);
        seenPageIds.add(p.id);
      }
      for (const g of groupList) {
        expect(seenGroupIds.has(g.id)).toBe(false);
        seenGroupIds.add(g.id);
      }
      for (const s of serviceList) {
        expect(seenServiceIds.has(s.id)).toBe(false);
        seenServiceIds.add(s.id);
        expect(s.url).toMatch(/\.example\b|192\.0\.2\.|198\.51\.100\.|203\.0\.113\./);
      }
    }
  });

  it('provides honest empty and unknown states without fabricating availability history', async () => {
    const store = new PlaygroundStore();
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    store.switchScenario('empty-dashboard');
    expect(await client.request(services.list)).toEqual([]);
    expect(await client.request(groups.list)).toEqual([]);

    store.switchScenario('monitoring');
    const monServices = await client.request(services.list);
    const unknownService = monServices.find((s) => s.name === 'Archive Scratch');
    expect(unknownService).toBeDefined();
    const monStatuses = await client.request(services.status);
    expect(monStatuses[unknownService!.id]?.status).toBe('unknown');
    expect(monStatuses[unknownService!.id]?.lastAttempt).toBeNull();
    const monUptime = await client.request(services.serviceUptime, {
      params: { id: String(unknownService!.id) },
      query: { range: '24h' },
    });
    expect(monUptime.uptimePct).toBeNull();
    expect(monUptime.checks).toBe(0);
  });

  it('scopes edits to their scenario and resets each scenario independently', () => {
    const store = new PlaygroundStore();
    store.mutate((state) => {
      state.services[0]!.name = 'Edited Home Starter Service';
    });

    store.switchScenario('media-server');
    expect(store.getState().services.some((s) => s.name === 'Edited Home Starter Service')).toBe(
      false,
    );
    store.mutate((state) => {
      state.services[0]!.name = 'Edited Media Service';
    });

    // Resetting media-server does not disturb home-starter edits.
    store.resetScenario('media-server');
    expect(store.getState().services[0]!.name).toBe('Jellyfin');

    store.switchScenario('home-starter');
    expect(store.getState().services[0]!.name).toBe('Edited Home Starter Service');
  });
});

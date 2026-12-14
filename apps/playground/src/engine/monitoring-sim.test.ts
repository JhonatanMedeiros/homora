// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { incidents, monitoring, services } from '@homora/contracts';
import { createApiClient } from '@homora/contracts/client';
import { MINUTE_MS } from '../clock';
import { MAX_OBSERVATIONS_PER_SERVICE } from '../types';
import { PlaygroundController } from './controller';
import { simulateServiceEvent, tickSimulatedMetrics } from './monitoring-sim';
import { createPlaygroundTransport } from './router';
import { PlaygroundStore } from './store';

describe('interactive monitoring simulation and clock', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('orders events, distinguishes slowdown from downtime, prevents duplicate incidents, and records exact recovery duration', async () => {
    const store = new PlaygroundStore({ initialScenario: 'home-starter' });
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });
    const targetId = store.getState().services[0]!.id;

    // 1. Simulate slowdown -> degraded (available + high latency), NO open downtime incident.
    const slowRes = simulateServiceEvent(store, targetId, 'slowdown');
    expect(slowRes).not.toBeNull();
    let statusMap = await client.request(services.status);
    expect(statusMap[targetId]?.status).toBe('available');
    expect(statusMap[targetId]?.latencyMs).toBeGreaterThanOrEqual(880);
    let overview = await client.request(monitoring.statusOverview);
    expect(overview.open[targetId]).toBeUndefined();

    // 2. Simulate failure -> opens exactly one incident.
    store.clock.advance(2 * MINUTE_MS);
    const fail1 = simulateServiceEvent(store, targetId, 'failure');
    expect(fail1?.incidentId).not.toBeNull();
    statusMap = await client.request(services.status);
    expect(statusMap[targetId]?.status).toBe('unavailable');

    // 3. Repeated failure -> increments failedChecks without duplicating open incident!
    store.clock.advance(3 * MINUTE_MS);
    const fail2 = simulateServiceEvent(store, targetId, 'failure');
    expect(fail2?.incidentId).toBe(fail1?.incidentId);
    expect(fail2!.observedAt).toBeGreaterThan(fail1!.observedAt);

    let incList = await client.request(incidents.list, { params: { id: String(targetId) } });
    const openIncidents = incList.incidents.filter((inc) => inc.endedAt === null);
    expect(openIncidents).toHaveLength(1);
    expect(openIncidents[0]?.failedChecks).toBe(2);

    // 4. Recovery -> closes the open incident once with exact duration and preserves history.
    store.clock.advance(5 * MINUTE_MS);
    const rec1 = simulateServiceEvent(store, targetId, 'recovery');
    expect(rec1?.incidentId).toBe(fail1?.incidentId);
    statusMap = await client.request(services.status);
    expect(statusMap[targetId]?.status).toBe('available');
    expect(statusMap[targetId]?.latencyMs).toBeLessThan(100);

    incList = await client.request(incidents.list, { params: { id: String(targetId) } });
    const closed = incList.incidents.find((inc) => inc.id === fail1?.incidentId);
    expect(closed?.endedAt).toBe(rec1?.observedAt);
    expect((closed!.endedAt! - closed!.startedAt) / MINUTE_MS).toBe(8);

    // 5. Repeated recovery does not change closed timestamp or duplicate updates.
    const updatesBefore = (
      await client.request(incidents.updates, {
        params: { id: String(targetId), incidentId: String(fail1!.incidentId) },
      })
    ).updates.length;
    store.clock.advance(2 * MINUTE_MS);
    simulateServiceEvent(store, targetId, 'recovery');
    const updatesAfter = (
      await client.request(incidents.updates, {
        params: { id: String(targetId), incidentId: String(fail1!.incidentId) },
      })
    ).updates.length;
    expect(updatesAfter).toBe(updatesBefore);

    // Latency series reflects the simulated events through the real contract.
    const latency = await client.request(monitoring.latency, {
      params: { id: String(targetId) },
      query: { range: '24h' },
    });
    expect(latency.max).toBeGreaterThanOrEqual(880);

    // Reset restores starting state.
    store.resetScenario('home-starter');
    overview = await client.request(monitoring.statusOverview);
    expect(overview.open[targetId]).toBeUndefined();
  });

  it('bounds retained samples on clock ticks, preserves unknown services, and pauses in hidden tabs', () => {
    vi.useFakeTimers();
    const controller = new PlaygroundController(
      new PlaygroundStore({ initialScenario: 'monitoring' }),
      { enablePersistence: false },
    );
    const monitoredId = controller.store.getState().services[0]!.id;
    const unknownService = controller.store
      .getState()
      .services.find((s) => s.name === 'Archive Scratch')!;

    for (let i = 0; i < MAX_OBSERVATIONS_PER_SERVICE + 40; i += 1) {
      tickSimulatedMetrics(controller.store, MINUTE_MS);
    }

    expect(controller.store.getState().observations[monitoredId]?.length).toBeLessThanOrEqual(
      MAX_OBSERVATIONS_PER_SERVICE,
    );
    // Unmonitored service keeps honest empty history.
    expect(controller.store.getState().observations[unknownService.id]).toEqual([]);
    expect(controller.store.getState().statuses[unknownService.id]?.status).toBe('unknown');

    // Hidden tab pauses periodic ticker.
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    const clockBefore = controller.store.clock.now();
    controller.startClockLoop(1000, MINUTE_MS);
    vi.advanceTimersByTime(5000);
    expect(controller.store.clock.now()).toBe(clockBefore);

    // Visible tab resumes periodic ticker.
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    vi.advanceTimersByTime(2500);
    expect(controller.store.clock.now()).toBeGreaterThan(clockBefore);

    controller.dispose();
  });
});

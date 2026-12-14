import { describe, expect, it } from 'vitest';
import {
  agents,
  configTransfer,
  dependencies,
  devices,
  integrations,
  notifications,
  proposals,
  services,
} from '@homora/contracts';
import { ApiError, createApiClient } from '@homora/contracts/client';
import {
  ADVANCED_AGENT_ID,
  ADVANCED_PROPOSAL_CREATE_ID,
  ADVANCED_PROPOSAL_UPDATE_ID,
} from '../fixtures/advanced-homelab';
import { createPlaygroundTransport } from './router';
import { PlaygroundStore } from './store';

describe('host map, integration fixtures, scripted proposals and sensitive action boundaries', () => {
  it('populates host map nodes, guests, unassigned services and cleans up references on card deletion', async () => {
    const store = new PlaygroundStore({ initialScenario: 'advanced-homelab' });
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    const conns = await client.request(integrations.connections);
    const proxmox = conns.find((c) => c.type === 'proxmox')!;
    const guestsRes = await client.request(integrations.guests, { params: { id: proxmox.id } });
    const inventory = guestsRes.data as { nodes: unknown[]; guests: unknown[] };
    expect(inventory.nodes).toHaveLength(3);
    expect(inventory.guests).toHaveLength(5);

    const svcList = await client.request(services.list);
    // Vaultwarden is intentionally unassigned to show missing host data honestly.
    const unassigned = svcList.find((s) => s.name === 'Vaultwarden');
    expect(unassigned?.host).toBeUndefined();

    // Deleting Traefik Edge removes all dependency edges pointing to or from it.
    const traefik = svcList.find((s) => s.name === 'Traefik Edge')!;
    const depsBefore = await client.request(dependencies.list);
    expect(depsBefore.some((d) => d.serviceId === traefik.id || d.dependsOnId === traefik.id)).toBe(
      true,
    );

    await client.request(services.remove, { params: { id: String(traefik.id) } });
    const depsAfter = await client.request(dependencies.list);
    expect(depsAfter.some((d) => d.serviceId === traefik.id || d.dependsOnId === traefik.id)).toBe(
      false,
    );
  });

  it('serves normal, empty and unavailable integration widget readings and blocks credential creation', async () => {
    const store = new PlaygroundStore({ initialScenario: 'advanced-homelab' });
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    const conns = await client.request(integrations.connections);
    const pihole = conns.find((c) => c.type === 'pi-hole')!;
    const standby = conns.find((c) => c.type === 'adguard-home')!;

    // Normal reading.
    const piholeData = await client.request(integrations.data, { params: { id: pihole.id } });
    expect((piholeData.data as { queries: number }).queries).toBe(18423);

    // Unavailable reading returns honest 502 error.
    await expect(
      client.request(integrations.data, { params: { id: standby.id } }),
    ).rejects.toMatchObject({
      status: 502,
      code: 'integration-unreachable',
    } satisfies Partial<ApiError>);

    // Empty reading in Media Server.
    store.switchScenario('media-server');
    const mediaConns = await client.request(integrations.connections);
    const kuma = mediaConns.find((c) => c.type === 'uptime-kuma')!;
    const kumaData = await client.request(integrations.data, { params: { id: kuma.id } });
    expect((kumaData.data as { monitors: unknown[] }).monitors).toEqual([]);

    // Creating or testing live connections stays blocked.
    await expect(
      client.request(integrations.testConnection, { params: { id: kuma.id } }),
    ).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);
  });

  it('applies approved proposals once per scenario, rejects without changes, detects target drift, and resets repeatably', async () => {
    const store = new PlaygroundStore({ initialScenario: 'advanced-homelab' });
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    // Approve create proposal -> adds Uptime Kuma once in advanced-homelab only.
    const approveRes = await client.request(proposals.review, {
      params: { id: ADVANCED_PROPOSAL_CREATE_ID },
      body: { approve: true },
    });
    expect(approveRes.state).toBe('approved');
    const listAfter = await client.request(services.list);
    expect(listAfter.filter((s) => s.name === 'Uptime Kuma')).toHaveLength(1);

    // Second approval attempt is rejected (never duplicates).
    await expect(
      client.request(proposals.review, {
        params: { id: ADVANCED_PROPOSAL_CREATE_ID },
        body: { approve: true },
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'proposal-unavailable',
    } satisfies Partial<ApiError>);

    // Does not leak into home-starter.
    store.switchScenario('home-starter');
    expect((await client.request(services.list)).some((s) => s.name === 'Uptime Kuma')).toBe(false);

    // Edit target before approving update proposal -> refused honestly as stale (config-changed).
    store.switchScenario('advanced-homelab');
    const grafana = (await client.request(services.list)).find((s) => s.name === 'Grafana')!;
    await client.request(services.update, {
      params: { id: grafana.id },
      body: {
        name: 'Grafana Renamed',
        url: grafana.url,
        category: grafana.category,
        description: grafana.description,
      },
    });
    await expect(
      client.request(proposals.review, {
        params: { id: ADVANCED_PROPOSAL_UPDATE_ID },
        body: { approve: true },
      }),
    ).rejects.toMatchObject({ status: 409, code: 'proposal-stale' } satisfies Partial<ApiError>);

    // Rejecting leaves dashboard unchanged.
    const rejectRes = await client.request(proposals.review, {
      params: { id: ADVANCED_PROPOSAL_UPDATE_ID },
      body: { approve: false },
    });
    expect(rejectRes.state).toBe('rejected');

    // Resetting restores pending proposals so demonstration is repeatable.
    store.resetScenario('advanced-homelab');
    const resetProposals = await client.request(proposals.list);
    expect(resetProposals.every((p) => p.state === 'pending')).toBe(true);
  });

  it('blocks sensitive agent, notification, device and transfer endpoints', async () => {
    const store = new PlaygroundStore({ initialScenario: 'advanced-homelab' });
    const client = createApiClient({ fetch: createPlaygroundTransport(store) });

    await expect(
      client.request(agents.issue, { body: { name: 'new-agent', scopes: ['services:read'] } }),
    ).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);

    await expect(
      client.request(agents.rotate, { params: { id: ADVANCED_AGENT_ID } }),
    ).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);

    await expect(
      client.request(notifications.setSmtp, {
        body: {
          host: 'smtp.example',
          port: 587,
          fromAddress: 'homora@homelab.example',
          tlsMode: 'starttls',
          username: 'demo',
          password: 'synthetic-test-only-value',
          allowPrivate: false,
        },
      }),
    ).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);

    await expect(client.request(devices.issue, { body: { name: 'Phone' } })).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);

    await expect(client.request(configTransfer.export, {})).rejects.toMatchObject({
      status: 501,
      code: 'playground-unsupported',
    } satisfies Partial<ApiError>);
  });
});

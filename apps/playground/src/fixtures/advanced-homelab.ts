import type { Service } from '@homora/shared';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../clock';
import { seedObservations } from '../engine/history';
import type { ScenarioState } from '../types';
import { buildSummaryPageWidgets, createEmptyScenarioBase, recomputePageCounts } from './shared';

const BASE = 3000;
const GB = 1024 ** 3;

export const ADVANCED_AGENT_ID = 'f0e1d2c3b4a5968778695a4b3c2d1e01';
export const ADVANCED_PROPOSAL_CREATE_ID = 'a1b2c3d4e5f60718293a4b5c6d7e8f01';
export const ADVANCED_PROPOSAL_UPDATE_ID = 'a1b2c3d4e5f60718293a4b5c6d7e8f02';

/**
 * Advanced Homelab scenario: multiple Proxmox hosts and guests, mapped service dependencies,
 * integration widgets in normal and unavailable states, and scripted agent proposals to review.
 */
export function buildAdvancedHomelab(now: number): ScenarioState {
  const state = createEmptyScenarioBase('advanced-homelab', BASE);
  const infraPageId = BASE + 1;
  const appsPageId = BASE + 2;
  const pveConnId = BASE + 151;
  const piholeConnId = BASE + 152;
  const adguardConnId = BASE + 153;

  state.pages = [
    { id: infraPageId, name: 'Infrastructure', position: 0, groups: 2, widgets: 0 },
    { id: appsPageId, name: 'Observability & Apps', position: 1, groups: 2, widgets: 0 },
  ];

  state.groups = [
    { id: BASE + 10, name: 'Compute & Edge', position: 0, pageId: infraPageId, columns: null },
    { id: BASE + 11, name: 'Network & Storage', position: 1, pageId: infraPageId, columns: null },
    { id: BASE + 12, name: 'Observability', position: 0, pageId: appsPageId, columns: null },
    { id: BASE + 13, name: 'Developer Tools', position: 1, pageId: appsPageId, columns: null },
  ];

  const services: Service[] = [
    {
      id: BASE + 21,
      name: 'Proxmox Atlas',
      url: 'https://pve-atlas.lab.example:8006',
      category: 'Compute & Edge',
      description: 'Primary hypervisor node (64 GB RAM)',
      icon: 'brand:proxmox',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 0,
      hostExternal: true,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 22,
      name: 'Traefik Edge',
      url: 'https://edge.lab.example',
      category: 'Compute & Edge',
      description: 'Reverse proxy and local TLS termination',
      icon: 'brand:traefik',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 30,
      pinned: true,
      pinnedPosition: 1,
      host: { connectionId: pveConnId, node: 'pve-atlas', vmid: 101, type: 'lxc' },
      openTarget: 'new-tab',
    },
    {
      id: BASE + 23,
      name: 'Pi-hole Core',
      url: 'https://dns.lab.example',
      category: 'Network & Storage',
      description: 'Internal DNS resolver and ad-blocking',
      icon: 'brand:pi-hole',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 30,
      pinned: true,
      pinnedPosition: 2,
      host: { connectionId: pveConnId, node: 'pve-atlas', vmid: 102, type: 'lxc' },
      openTarget: 'new-tab',
    },
    {
      id: BASE + 24,
      name: 'TrueNAS Pool',
      url: 'https://nas.lab.example',
      category: 'Network & Storage',
      description: 'ZFS storage shares and snapshots',
      icon: 'brand:truenas',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      hostExternal: true,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 25,
      name: 'Prometheus',
      url: 'https://prom.lab.example',
      category: 'Observability',
      description: 'Metrics scraping and alert rules',
      icon: 'brand:prometheus',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 30,
      pinned: false,
      host: { connectionId: pveConnId, node: 'pve-borealis', vmid: 201, type: 'qemu' },
      openTarget: 'new-tab',
    },
    {
      id: BASE + 26,
      name: 'Grafana',
      url: 'https://grafana.lab.example',
      category: 'Observability',
      description: 'Dashboards for hosts and containers',
      icon: 'brand:grafana',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 3,
      host: { connectionId: pveConnId, node: 'pve-borealis', vmid: 201, type: 'qemu' },
      openTarget: 'new-tab',
    },
    {
      id: BASE + 27,
      name: 'Forgejo',
      url: 'https://git.lab.example',
      category: 'Developer Tools',
      description: 'Self-hosted Git repositories and runners',
      icon: 'brand:forgejo',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      host: { connectionId: pveConnId, node: 'pve-borealis', vmid: 202, type: 'lxc' },
      openTarget: 'new-tab',
    },
    {
      id: BASE + 28,
      name: 'Vaultwarden',
      url: 'https://vault.lab.example',
      category: 'Developer Tools',
      description: 'Local password vault (unassigned host example)',
      icon: 'brand:bitwarden',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
  ];
  state.services = services;

  // Traefik -> Pi-hole, Grafana -> Prometheus, Forgejo -> TrueNAS & Traefik.
  state.dependencies = [
    { serviceId: BASE + 22, dependsOnId: BASE + 23 },
    { serviceId: BASE + 26, dependsOnId: BASE + 25 },
    { serviceId: BASE + 27, dependsOnId: BASE + 24 },
    { serviceId: BASE + 27, dependsOnId: BASE + 22 },
  ];

  for (const [index, service] of services.entries()) {
    const obs = seedObservations(now, {
      seed: service.id,
      baseLatencyMs: 18 + index * 11,
    });
    state.observations[service.id] = obs;
    const latest = obs.at(-1)!;
    state.statuses[service.id] = {
      status: latest.status,
      reason: latest.reason,
      httpStatus: latest.httpStatus ?? 200,
      latencyMs: latest.latencyMs ?? 24,
      lastAttempt: new Date(latest.observedAt).toISOString(),
    };
    state.monitorSettings[service.id] = {
      failureThreshold: 2,
      recoveryThreshold: 1,
      degradedLatencyMs: 500,
    };
  }

  // Connections: Proxmox (ok + host inventory), Pi-hole (ok), AdGuard Secondary (unavailable).
  state.connections = [
    {
      id: pveConnId,
      type: 'proxmox',
      name: 'Lab Cluster (simulated)',
      url: 'https://pve-atlas.lab.example:8006',
      allowPrivate: true,
      hasSecret: true,
      hasCa: false,
      lastTest: { at: now - 15 * MINUTE_MS, result: 'ok' },
    },
    {
      id: piholeConnId,
      type: 'pi-hole',
      name: 'Pi-hole Core (simulated)',
      url: 'https://dns.lab.example',
      allowPrivate: true,
      hasSecret: true,
      hasCa: false,
      lastTest: { at: now - 15 * MINUTE_MS, result: 'ok' },
    },
    {
      id: adguardConnId,
      type: 'adguard-home',
      name: 'Standby DNS (unavailable example)',
      url: 'https://dns-standby.lab.example',
      username: 'readonly',
      allowPrivate: true,
      hasSecret: true,
      hasCa: false,
      lastTest: { at: now - 2 * HOUR_MS, result: 'unreachable' },
    },
  ];

  state.connectionReadings[pveConnId] = {
    state: 'ok',
    data: {
      vms: { running: 2, total: 3 },
      containers: { running: 3, total: 4 },
      cpu: 24,
      memory: 58,
      disk: 41,
    },
    checkedAt: new Date(now).toISOString(),
  };

  state.hostGuests[pveConnId] = {
    state: 'ok',
    data: {
      nodes: [
        {
          name: 'pve-atlas',
          status: 'online',
          metrics: {
            cpu: 0.19,
            memory: { used: Math.round(28.4 * GB), total: 64 * GB },
            disk: { used: 310 * GB, total: 1000 * GB },
          },
        },
        {
          name: 'pve-borealis',
          status: 'online',
          metrics: {
            cpu: 0.34,
            memory: { used: Math.round(19.2 * GB), total: 32 * GB },
            disk: { used: 420 * GB, total: 800 * GB },
          },
        },
        {
          name: 'pve-cold-standby',
          status: 'offline',
        },
      ],
      guests: [
        {
          vmid: 101,
          name: 'edge-proxy',
          type: 'lxc',
          node: 'pve-atlas',
          status: 'running',
          metrics: { cpu: 0.04, memory: { used: Math.round(0.4 * GB), total: 1 * GB } },
        },
        {
          vmid: 102,
          name: 'dns-core',
          type: 'lxc',
          node: 'pve-atlas',
          status: 'running',
          metrics: { cpu: 0.02, memory: { used: Math.round(0.3 * GB), total: 1 * GB } },
        },
        {
          vmid: 201,
          name: 'metrics-vm',
          type: 'qemu',
          node: 'pve-borealis',
          status: 'running',
          metrics: { cpu: 0.21, memory: { used: Math.round(6.1 * GB), total: 8 * GB } },
        },
        {
          vmid: 202,
          name: 'git-runner',
          type: 'lxc',
          node: 'pve-borealis',
          status: 'running',
          metrics: { cpu: 0.09, memory: { used: Math.round(1.8 * GB), total: 4 * GB } },
        },
        {
          vmid: 203,
          name: 'sandbox-vm',
          type: 'qemu',
          node: 'pve-borealis',
          status: 'stopped',
        },
      ],
    },
    checkedAt: new Date(now).toISOString(),
  };

  state.connectionReadings[piholeConnId] = {
    state: 'ok',
    data: {
      queries: 18423,
      blocked: 4118,
      percent: 22.4,
      domains: 148200,
      blocking: 'enabled',
    },
    checkedAt: new Date(now).toISOString(),
  };

  state.connectionReadings[adguardConnId] = {
    state: 'unavailable',
    data: null,
    errorCode: 'integration-unreachable',
    checkedAt: new Date(now - 2 * HOUR_MS).toISOString(),
  };

  state.integrationWidgets = [
    {
      id: BASE + 161,
      integrationId: pveConnId,
      type: 'proxmox',
      name: 'Lab Cluster',
      serviceId: BASE + 21,
      hiddenFields: [],
    },
    {
      id: BASE + 162,
      integrationId: piholeConnId,
      type: 'pi-hole',
      name: 'Pi-hole DNS',
      serviceId: BASE + 23,
      hiddenFields: [],
    },
  ];

  const infraSummary = buildSummaryPageWidgets(infraPageId, BASE + 200);
  const appsSummary = buildSummaryPageWidgets(appsPageId, BASE + 230);
  state.pageWidgets = [
    ...infraSummary,
    {
      id: BASE + 260,
      pageId: infraPageId,
      type: 'proxmox',
      name: 'Lab Cluster',
      config: {},
      connectionId: pveConnId,
      position: infraSummary.length,
      version: 1,
      size: 'normal',
    },
    {
      id: BASE + 261,
      pageId: infraPageId,
      type: 'pi-hole',
      name: 'Pi-hole DNS',
      config: {},
      connectionId: piholeConnId,
      position: infraSummary.length + 1,
      version: 1,
      size: 'normal',
    },
    {
      id: BASE + 262,
      pageId: infraPageId,
      type: 'adguard-home',
      name: 'Standby DNS',
      config: {},
      connectionId: adguardConnId,
      position: infraSummary.length + 2,
      version: 1,
      size: 'normal',
    },
    ...appsSummary,
  ];

  // Scripted simulated agent and reviewable proposals.
  state.agents = [
    {
      id: ADVANCED_AGENT_ID,
      name: 'homelab-organizer',
      scopes: JSON.stringify(['services:read', 'proposals:create', 'proxmox:read']),
      revokedAt: null,
      createdAt: now - 5 * DAY_MS,
    },
  ];

  state.proposals = [
    {
      id: ADVANCED_PROPOSAL_CREATE_ID,
      diff: JSON.stringify({
        op: 'create',
        page: 'Observability & Apps',
        service: {
          name: 'Uptime Kuma',
          url: 'https://status.lab.example',
          category: 'Observability',
          description: 'External status aggregator suggested by homelab-organizer',
          icon: 'brand:uptime-kuma',
          allowPrivate: true,
          checkType: 'http',
          checkInterval: 60,
        },
      }),
      expiresAt: now + 24 * HOUR_MS,
      state: 'pending',
      author: ADVANCED_AGENT_ID,
      createdAt: now - 12 * MINUTE_MS,
    },
    {
      id: ADVANCED_PROPOSAL_UPDATE_ID,
      diff: JSON.stringify({
        op: 'update',
        id: BASE + 26,
        service: {
          name: 'Grafana',
          url: 'https://grafana.lab.example',
          category: 'Observability',
          description: 'Dashboards for hosts, containers and SLO alert rules',
          icon: 'brand:grafana',
          allowPrivate: true,
          checkType: 'http',
          checkInterval: 30,
        },
      }),
      expiresAt: now + 24 * HOUR_MS,
      state: 'pending',
      author: ADVANCED_AGENT_ID,
      createdAt: now - 8 * MINUTE_MS,
    },
  ];

  state.activityEvents = [
    {
      id: BASE + 401,
      createdAt: now - 12 * MINUTE_MS,
      kind: 'proposal',
      action: 'proposal.created',
      outcome: 'success',
      actor: { type: 'agent', name: 'homelab-organizer', id: ADVANCED_AGENT_ID },
      detail: 'Proposed adding Uptime Kuma to Observability',
      ipAddress: '198.51.100.20',
      proposalId: ADVANCED_PROPOSAL_CREATE_ID,
    },
  ];

  state.pages = recomputePageCounts(state);
  return state;
}

import type { Service } from '@homora/shared';
import { HOUR_MS, MINUTE_MS } from '../clock';
import { seedObservations } from '../engine/history';
import type { ScenarioState } from '../types';
import { buildSummaryPageWidgets, createEmptyScenarioBase, recomputePageCounts } from './shared';

const BASE = 1000;

/**
 * Home Starter (default first-visit scenario): a tidy home dashboard with Core and Media groups,
 * pinned favorites, one slower media card, and a resolved historical incident.
 * All addresses use RFC 2606 (.example) and RFC 5737 (192.0.2.0/24) documentation ranges.
 */
export function buildHomeStarter(now: number): ScenarioState {
  const state = createEmptyScenarioBase('home-starter', BASE);
  const pageId = BASE + 1;
  state.pages = [{ id: pageId, name: 'Home', position: 0, groups: 2, widgets: 0 }];
  state.groups = [
    { id: BASE + 10, name: 'Core', position: 0, pageId, columns: null },
    { id: BASE + 11, name: 'Media', position: 1, pageId, columns: null },
  ];

  const services: Service[] = [
    {
      id: BASE + 21,
      name: 'Home Assistant',
      url: 'https://ha.home.example',
      category: 'Core',
      description: 'Home automation hub and sensors',
      icon: 'brand:home-assistant',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 0,
      openTarget: 'new-tab',
      links: [
        {
          id: BASE + 91,
          url: 'https://192.0.2.10:8123',
          name: 'Local LAN',
          openTarget: 'new-tab',
          type: { id: BASE + 81, name: 'LAN', color: 'green' },
        },
      ],
    },
    {
      id: BASE + 22,
      name: 'AdGuard Home',
      url: 'https://dns.home.example',
      category: 'Core',
      description: 'Network-wide DNS filtering',
      icon: 'brand:adguard-home',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 1,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 23,
      name: 'Paperless-ngx',
      url: 'https://docs.home.example',
      category: 'Core',
      description: 'Household document archive and OCR',
      icon: 'brand:paperless-ngx',
      position: 2,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 24,
      name: 'Jellyfin',
      url: 'https://media.home.example',
      category: 'Media',
      description: 'Movies, series and living-room streaming',
      icon: 'brand:jellyfin',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 2,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 25,
      name: 'Immich',
      url: 'https://photos.home.example',
      category: 'Media',
      description: 'Self-hosted photo and video backups',
      icon: 'brand:immich',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 26,
      name: 'Navidrome',
      url: 'https://music.home.example',
      category: 'Media',
      description: 'Personal music library and streaming',
      icon: 'brand:navidrome',
      position: 2,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
  ];
  state.services = services;

  state.tags = {
    [BASE + 21]: ['automation', 'core'],
    [BASE + 22]: ['dns', 'core'],
    [BASE + 24]: ['streaming', 'media'],
    [BASE + 25]: ['photos', 'backup'],
  };

  const configs: { id: number; base: number; slowSteps?: number[]; downSteps?: number[] }[] = [
    { id: BASE + 21, base: 24 },
    { id: BASE + 22, base: 14 },
    { id: BASE + 23, base: 46 },
    { id: BASE + 24, base: 38, downSteps: [18, 19] },
    { id: BASE + 25, base: 52, slowSteps: [0, 1] },
    { id: BASE + 26, base: 28 },
  ];

  for (const cfg of configs) {
    const obs = seedObservations(now, {
      seed: cfg.id,
      baseLatencyMs: cfg.base,
      slowSteps: cfg.slowSteps,
      downSteps: cfg.downSteps,
    });
    state.observations[cfg.id] = obs;
    const latest = obs.at(-1)!;
    state.statuses[cfg.id] = {
      status: latest.status,
      reason: latest.reason,
      httpStatus: latest.httpStatus ?? 200,
      latencyMs: latest.latencyMs ?? cfg.base,
      lastAttempt: new Date(latest.observedAt).toISOString(),
    };
    state.monitorSettings[cfg.id] = {
      failureThreshold: 2,
      recoveryThreshold: 1,
      degradedLatencyMs: 500,
    };
  }

  // One resolved historical incident on Jellyfin so the timeline has real history.
  const incidentId = BASE + 301;
  state.incidents = [
    {
      id: incidentId,
      serviceId: BASE + 24,
      startedAt: now - 9 * HOUR_MS - 30 * MINUTE_MS,
      endedAt: now - 9 * HOUR_MS,
      reason: 'no-response',
      httpStatus: null,
      failedChecks: 3,
      origin: 'automatic',
    },
  ];
  state.incidentUpdates[incidentId] = [
    {
      id: BASE + 311,
      incidentId,
      phase: 'resolved',
      message: 'Transcoder container restarted after library scan.',
      isPublic: false,
      author: { kind: 'user', name: 'Alex Rivera' },
      createdAt: now - 9 * HOUR_MS,
      editedAt: null,
      deletable: true,
    },
  ];

  // Built-in summary widgets + a helpful local clock widget.
  const summaryWidgets = buildSummaryPageWidgets(pageId, BASE + 200);
  state.pageWidgets = [
    ...summaryWidgets,
    {
      id: BASE + 250,
      pageId,
      type: 'clock',
      name: 'Lab Clock',
      config: { hourFormat: '24h', timeZone: 'UTC', seconds: false, date: true },
      connectionId: null,
      position: summaryWidgets.length,
      version: 1,
      size: 'normal',
    },
  ];

  state.activityEvents = [
    {
      id: BASE + 401,
      createdAt: now - 2 * HOUR_MS,
      kind: 'proposal',
      action: 'service.updated',
      outcome: 'success',
      actor: { type: 'user', name: 'Alex Rivera' },
      detail: 'Pinned Jellyfin to Home summary',
      ipAddress: '192.0.2.15',
      proposalId: null,
    },
  ];

  state.pages = recomputePageCounts(state);
  return state;
}

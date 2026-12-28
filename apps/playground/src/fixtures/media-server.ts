import type { Service } from '@homora/shared';
import { HOUR_MS } from '../clock';
import { seedObservations } from '../engine/history';
import type { ScenarioState } from '../types';
import { buildSummaryPageWidgets, createEmptyScenarioBase, recomputePageCounts } from './shared';

const BASE = 2000;

/**
 * Media Server scenario: fictional streaming, music, books, photos and media-automation stack
 * organized across two pages (`Streaming` and `Downloads`) with representative integration widgets.
 */
export function buildMediaServer(now: number): ScenarioState {
  const state = createEmptyScenarioBase('media-server', BASE);
  const streamingPageId = BASE + 1;
  const downloadsPageId = BASE + 2;

  state.pages = [
    { id: streamingPageId, name: 'Streaming', position: 0, groups: 2, widgets: 0 },
    { id: downloadsPageId, name: 'Downloads', position: 1, groups: 1, widgets: 0 },
  ];

  state.groups = [
    { id: BASE + 10, name: 'Video & Audio', position: 0, pageId: streamingPageId, columns: null },
    {
      id: BASE + 11,
      name: 'Photos & Reading',
      position: 1,
      pageId: streamingPageId,
      columns: null,
    },
    { id: BASE + 12, name: 'Automation', position: 0, pageId: downloadsPageId, columns: null },
  ];

  const services: Service[] = [
    {
      id: BASE + 21,
      name: 'Jellyfin',
      url: 'https://jellyfin.media.example',
      category: 'Video & Audio',
      description: '4K movies, series and live TV transcoding',
      icon: 'brand:jellyfin',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 0,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 22,
      name: 'Navidrome',
      url: 'https://music.media.example',
      category: 'Video & Audio',
      description: 'FLAC music catalog with Subsonic API',
      icon: 'brand:navidrome',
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
      name: 'Audiobookshelf',
      url: 'https://audio.media.example',
      category: 'Video & Audio',
      description: 'Audiobooks and synced podcast library',
      icon: 'brand:audiobookshelf',
      position: 2,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 24,
      name: 'Immich',
      url: 'https://photos.media.example',
      category: 'Photos & Reading',
      description: 'Family photo timeline and automatic phone backup',
      icon: 'brand:immich',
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
      name: 'Kavita',
      url: 'https://books.media.example',
      category: 'Photos & Reading',
      description: 'Comics, manga and e-book reader',
      icon: 'brand:kavita',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 26,
      name: 'Sonarr',
      url: 'https://tv.media.example',
      category: 'Automation',
      description: 'Series calendar and episode organizer',
      icon: 'brand:sonarr',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 27,
      name: 'Radarr',
      url: 'https://movies.media.example',
      category: 'Automation',
      description: 'Movie collection manager',
      icon: 'brand:radarr',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 28,
      name: 'Bazarr',
      url: 'https://subs.media.example',
      category: 'Automation',
      description: 'Automatic multilingual subtitles',
      icon: 'brand:bazarr',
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
    [BASE + 21]: ['4k', 'streaming'],
    [BASE + 22]: ['audio', 'flac'],
    [BASE + 24]: ['photos', 'family'],
    [BASE + 26]: ['automation'],
    [BASE + 27]: ['automation'],
  };

  for (const [index, service] of services.entries()) {
    const obs = seedObservations(now, {
      seed: service.id,
      baseLatencyMs: 26 + index * 9,
      slowSteps: service.id === BASE + 24 ? [0] : undefined,
    });
    state.observations[service.id] = obs;
    const latest = obs.at(-1)!;
    state.statuses[service.id] = {
      status: latest.status,
      reason: latest.reason,
      httpStatus: latest.httpStatus ?? 200,
      latencyMs: latest.latencyMs ?? 30,
      lastAttempt: new Date(latest.observedAt).toISOString(),
    };
    state.monitorSettings[service.id] = {
      failureThreshold: 2,
      recoveryThreshold: 1,
      degradedLatencyMs: 550,
    };
  }

  // Simulated Jellyfin (normal) + Uptime Kuma (empty monitors) connections.
  const jfConnId = BASE + 151;
  const kumaConnId = BASE + 152;
  state.connections = [
    {
      id: jfConnId,
      type: 'jellyfin',
      name: 'Living Room Jellyfin (simulated)',
      url: 'https://jellyfin.media.example',
      allowPrivate: true,
      hasSecret: false,
      hasCa: false,
      lastTest: { at: now - HOUR_MS, result: 'ok' },
    },
    {
      id: kumaConnId,
      type: 'uptime-kuma',
      name: 'Media Status Feed (empty)',
      url: 'https://status.media.example',
      slug: 'media',
      allowPrivate: true,
      hasSecret: false,
      hasCa: false,
      lastTest: { at: now - HOUR_MS, result: 'ok' },
    },
  ];

  state.connectionReadings[jfConnId] = {
    state: 'ok',
    data: { name: 'Living Room Media', version: '10.10.6' },
    checkedAt: new Date(now).toISOString(),
  };
  state.connectionReadings[kumaConnId] = {
    state: 'empty',
    data: { monitors: [], up: 0, down: 0, pending: 0, maintenance: 0, unknown: 0 },
    checkedAt: new Date(now).toISOString(),
  };

  state.integrationWidgets = [
    {
      id: BASE + 161,
      integrationId: jfConnId,
      type: 'jellyfin',
      name: 'Jellyfin Server',
      serviceId: BASE + 21,
      hiddenFields: [],
    },
  ];

  const streamSummary = buildSummaryPageWidgets(streamingPageId, BASE + 200);
  const dlSummary = buildSummaryPageWidgets(downloadsPageId, BASE + 230);
  state.pageWidgets = [
    ...streamSummary,
    {
      id: BASE + 260,
      pageId: streamingPageId,
      type: 'jellyfin',
      name: 'Jellyfin Server',
      config: {},
      connectionId: jfConnId,
      position: streamSummary.length,
      version: 1,
      size: 'normal',
    },
    {
      id: BASE + 261,
      pageId: streamingPageId,
      type: 'uptime-kuma',
      name: 'Media Status Feed',
      config: {},
      connectionId: kumaConnId,
      position: streamSummary.length + 1,
      version: 1,
      size: 'normal',
    },
    ...dlSummary,
  ];

  state.pages = recomputePageCounts(state);
  return state;
}

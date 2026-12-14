import type { HostLink, LinkColor, OpenTarget, Service, ServiceLink } from '@homora/shared';
import { isRecord } from '@homora/utils';
import { buildSummaryPageWidgets, recomputePageCounts } from '../fixtures/shared';
import type { ScenarioState } from '../types';
import { emptyResponse, errorResponse, jsonResponse, matchPath, parsePositiveId } from './http';
import type { PlaygroundStore } from './store';

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function nullableStr(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function safeServiceUrl(raw: string): string | null {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function normalizeLinks(raw: unknown, state: ScenarioState, store: PlaygroundStore): ServiceLink[] {
  if (!Array.isArray(raw)) return [];
  const out: ServiceLink[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const url = safeServiceUrl(str(item.url));
    if (!url) continue;
    const typeId = typeof item.typeId === 'number' ? item.typeId : null;
    const foundType = typeId ? state.linkTypes.find((lt) => lt.id === typeId) : undefined;
    out.push({
      id: store.allocateId(),
      url,
      name: str(item.name),
      openTarget:
        item.openTarget === 'same-tab' || item.openTarget === 'new-tab' ? item.openTarget : null,
      type: foundType ? { id: foundType.id, name: foundType.name, color: foundType.color } : null,
    });
  }
  return out;
}

function ensureGroup(state: ScenarioState, store: PlaygroundStore, name: string, pageId?: number) {
  if (state.groups.some((g) => g.name === name)) return;
  const targetPage = pageId ?? state.pages[0]?.id ?? null;
  state.groups.push({
    id: store.allocateId(),
    name,
    position: state.groups.length,
    pageId: targetPage,
    columns: null,
  });
  state.pages = recomputePageCounts(state);
}

/** Deletes a service and cascades every dependent record so no dangling references remain. */
export function cascadeDeleteService(state: ScenarioState, serviceId: number): boolean {
  const index = state.services.findIndex((s) => s.id === serviceId);
  if (index < 0) return false;
  state.services.splice(index, 1);
  delete state.statuses[serviceId];
  delete state.observations[serviceId];
  delete state.monitorSettings[serviceId];
  delete state.acknowledgements[serviceId];
  delete state.tags[serviceId];
  const removedIncidents = new Set(
    state.incidents.filter((inc) => inc.serviceId === serviceId).map((inc) => inc.id),
  );
  state.incidents = state.incidents.filter((inc) => inc.serviceId !== serviceId);
  for (const incId of removedIncidents) delete state.incidentUpdates[incId];
  state.maintenance = state.maintenance.filter((win) => win.serviceId !== serviceId);
  state.dependencies = state.dependencies.filter(
    (dep) => dep.serviceId !== serviceId && dep.dependsOnId !== serviceId,
  );
  state.resourceLinks = state.resourceLinks.filter((rl) => rl.serviceId !== serviceId);
  state.integrationWidgets = state.integrationWidgets.filter((w) => w.serviceId !== serviceId);
  state.inboxItems = state.inboxItems.filter((item) => item.serviceId !== serviceId);
  for (const hb of state.heartbeats) {
    if (hb.serviceId === serviceId) hb.serviceId = null;
  }
  return true;
}

/** Handles CRUD and ordering writes for services, groups, pages, widgets, dependencies and link types. */
export function handleCatalogWrite(
  store: PlaygroundStore,
  method: string,
  pathname: string,
  searchParams: URLSearchParams,
  body: unknown,
): Response | null {
  if (method === 'POST' && pathname === '/api/services') {
    if (!isRecord(body)) return errorResponse(400, 'invalid-service');
    const name = str(body.name);
    const url = safeServiceUrl(str(body.url));
    const category = str(body.category) || 'Services';
    if (!name || !url) return errorResponse(400, 'invalid-service');
    const created = store.mutate((state) => {
      ensureGroup(state, store, category);
      const id = store.allocateId();
      const service: Service = {
        id,
        name,
        url,
        alias: nullableStr(body.alias),
        category,
        description: str(body.description),
        icon: str(body.icon),
        position:
          typeof body.position === 'number'
            ? body.position
            : state.services.filter((s) => s.category === category).length,
        allowPrivate: body.allowPrivate === true,
        checkInsecure: body.checkInsecure === true,
        openTarget: (body.openTarget === 'same-tab' ? 'same-tab' : 'new-tab') as OpenTarget,
        checkType:
          typeof body.checkType === 'string' ? (body.checkType as Service['checkType']) : 'http',
        checkInterval: typeof body.checkInterval === 'number' ? body.checkInterval : 60,
        expectedStatus:
          typeof body.expectedStatus === 'string' || typeof body.expectedStatus === 'number'
            ? body.expectedStatus
            : null,
        checkPath: nullableStr(body.checkPath),
        checkUrl: nullableStr(body.checkUrl),
        checkMatch: nullableStr(body.checkMatch),
        pinned: false,
        host: isRecord(body.host) ? (body.host as HostLink) : null,
        links: normalizeLinks(body.links, state, store),
      };
      state.services.push(service);
      // Never fabricate historical availability for newly created services.
      state.observations[id] = [];
      state.statuses[id] = {
        status: 'unknown',
        reason: 'unchecked',
        httpStatus: null,
        latencyMs: null,
        lastAttempt: null,
      };
      state.monitorSettings[id] = {
        failureThreshold: 2,
        recoveryThreshold: 1,
        degradedLatencyMs: 500,
      };
      return service;
    });
    return jsonResponse(created, 201);
  }

  if (method === 'PUT' && pathname === '/api/services/order') {
    if (!isRecord(body) || !Array.isArray(body.items))
      return errorResponse(400, 'invalid-card-order');
    store.mutate((state) => {
      for (const item of body.items as unknown[]) {
        if (!isRecord(item) || typeof item.id !== 'number') continue;
        const found = state.services.find((s) => s.id === item.id);
        if (!found) continue;
        if (typeof item.category === 'string' && item.category.trim()) {
          found.category = item.category.trim();
          ensureGroup(state, store, found.category);
        }
        if (typeof item.position === 'number') found.position = item.position;
      }
    });
    return jsonResponse({ ok: true });
  }

  if (method === 'PUT' && pathname === '/api/service-defaults') {
    if (!isRecord(body) || typeof body.allowPrivate !== 'boolean')
      return errorResponse(400, 'invalid-body');
    const allowPrivate = body.allowPrivate;
    store.mutate((state) => {
      state.allowPrivateDefault = allowPrivate;
    });
    return jsonResponse({ allowPrivate });
  }

  let match = matchPath('/api/services/:id', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-service');
    const name = str(body.name);
    const url = safeServiceUrl(str(body.url));
    const category = str(body.category);
    if (!name || !url || !category) return errorResponse(400, 'invalid-service');
    const updated = store.mutate((state) => {
      const target = state.services.find((s) => s.id === id);
      if (!target) return null;
      ensureGroup(state, store, category);
      target.name = name;
      target.url = url;
      target.category = category;
      target.description = str(body.description);
      target.icon = str(body.icon);
      target.alias = nullableStr(body.alias);
      if (typeof body.position === 'number') target.position = body.position;
      target.allowPrivate = body.allowPrivate === true;
      target.checkInsecure = body.checkInsecure === true;
      if (body.openTarget === 'same-tab' || body.openTarget === 'new-tab')
        target.openTarget = body.openTarget;
      if (typeof body.checkType === 'string')
        target.checkType = body.checkType as Service['checkType'];
      if (body.checkInterval === null || typeof body.checkInterval === 'number')
        target.checkInterval = body.checkInterval;
      if (body.links !== undefined) target.links = normalizeLinks(body.links, state, store);
      if (body.host !== undefined)
        target.host = isRecord(body.host) ? (body.host as HostLink) : null;
      return target;
    });
    return updated ? jsonResponse(updated) : errorResponse(404, 'service-not-found');
  }

  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    if (!id) return jsonResponse({ deleted: false }, 404);
    const deleted = store.mutate((state) => cascadeDeleteService(state, id));
    return jsonResponse({ deleted }, deleted ? 200 : 404);
  }

  match = matchPath('/api/services/:id/pin', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body) || typeof body.pinned !== 'boolean')
      return errorResponse(400, 'invalid-body');
    const pinned = body.pinned;
    const found = store.mutate((state) => {
      const target = state.services.find((s) => s.id === id);
      if (!target) return false;
      target.pinned = pinned;
      target.pinnedPosition = pinned ? state.services.filter((s) => s.pinned).length : null;
      return true;
    });
    return found ? jsonResponse({ pinned }) : errorResponse(404, 'service-not-found');
  }

  match = matchPath('/api/services/:id/tags', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body) || !Array.isArray(body.tags))
      return errorResponse(400, 'invalid-body');
    const tags = [
      ...new Set(
        (body.tags as unknown[])
          .filter((tag): tag is string => typeof tag === 'string')
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
    const ok = store.mutate((state) => {
      if (!state.services.some((s) => s.id === id)) return false;
      state.tags[id] = tags;
      return true;
    });
    return ok ? jsonResponse({ tags }) : errorResponse(404, 'service-not-found');
  }

  match = matchPath('/api/services/:id/host', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-body');
    const res = store.mutate((state) => {
      const target = state.services.find((s) => s.id === id);
      if (!target) return null;
      const host = isRecord(body.host) ? (body.host as HostLink) : null;
      const hostExternal = host ? false : body.external === true;
      target.host = host;
      target.hostExternal = hostExternal;
      return { host, hostExternal };
    });
    return res ? jsonResponse(res) : errorResponse(404, 'service-not-found');
  }

  match = matchPath('/api/services/:id/acknowledgement', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-body');
    const ack = store.mutate((state, now) => {
      if (!state.services.some((s) => s.id === id)) return null;
      const muteMinutes = typeof body.muteMinutes === 'number' ? body.muteMinutes : null;
      const value = {
        incidentId: typeof body.incidentId === 'number' ? body.incidentId : null,
        acknowledgedAt: now,
        mutedUntil: muteMinutes ? now + muteMinutes * 60_000 : null,
      };
      state.acknowledgements[id] = value;
      return value;
    });
    return ack ? jsonResponse(ack) : errorResponse(404, 'service-not-found');
  }

  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'service-not-found');
    store.mutate((state) => {
      delete state.acknowledgements[id];
    });
    return emptyResponse(204);
  }

  match = matchPath('/api/services/:id/dependencies', pathname);
  if (match && method === 'POST') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body) || typeof body.dependsOnId !== 'number')
      return errorResponse(400, 'invalid-dependency');
    const depId = body.dependsOnId;
    if (id === depId) return errorResponse(400, 'invalid-dependency');
    const created = store.mutate((state) => {
      if (!state.services.some((s) => s.id === id) || !state.services.some((s) => s.id === depId))
        return null;
      const exists = state.dependencies.find((d) => d.serviceId === id && d.dependsOnId === depId);
      if (exists) return exists;
      const dep = { serviceId: id, dependsOnId: depId };
      state.dependencies.push(dep);
      return dep;
    });
    return created ? jsonResponse(created, 201) : errorResponse(404, 'service-not-found');
  }

  match = matchPath('/api/services/:id/dependencies/:other', pathname);
  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    const other = parsePositiveId(match.other);
    if (!id || !other) return jsonResponse({ deleted: false }, 404);
    const deleted = store.mutate((state) => {
      const before = state.dependencies.length;
      state.dependencies = state.dependencies.filter(
        (d) => !(d.serviceId === id && d.dependsOnId === other),
      );
      return state.dependencies.length < before;
    });
    return jsonResponse({ deleted }, deleted ? 200 : 404);
  }

  return handleGroupsPagesWidgetsWrite(store, method, pathname, searchParams, body);
}

function handleGroupsPagesWidgetsWrite(
  store: PlaygroundStore,
  method: string,
  pathname: string,
  searchParams: URLSearchParams,
  body: unknown,
): Response | null {
  if (method === 'POST' && pathname === '/api/groups') {
    if (!isRecord(body)) return errorResponse(400, 'invalid-group-name');
    const name = str(body.name);
    if (!name) return errorResponse(400, 'invalid-group-name');
    const res = store.mutate((state) => {
      if (state.groups.some((g) => g.name.toLowerCase() === name.toLowerCase())) return null;
      const pageId =
        typeof body.pageId === 'number' && state.pages.some((p) => p.id === body.pageId)
          ? body.pageId
          : (state.pages[0]?.id ?? null);
      const group = {
        id: store.allocateId(),
        name,
        position: state.groups.length,
        pageId,
        columns: null,
      };
      state.groups.push(group);
      state.pages = recomputePageCounts(state);
      return group;
    });
    return res ? jsonResponse(res, 201) : errorResponse(409, 'group-exists');
  }

  if (method === 'PUT' && pathname === '/api/groups/order') {
    if (!isRecord(body) || !Array.isArray(body.ids))
      return errorResponse(400, 'invalid-group-order');
    store.mutate((state) => {
      const ids = body.ids as number[];
      for (const [index, groupId] of ids.entries()) {
        const group = state.groups.find((g) => g.id === groupId);
        if (group) group.position = index;
      }
      state.groups.sort((a, b) => a.position - b.position);
    });
    return jsonResponse({ ok: true });
  }

  let match = matchPath('/api/groups/:id', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-group-name');
    const name = str(body.name);
    if (!name) return errorResponse(400, 'invalid-group-name');
    const updated = store.mutate((state) => {
      const group = state.groups.find((g) => g.id === id);
      if (!group) return null;
      const previous = group.name;
      group.name = name;
      for (const service of state.services) {
        if (service.category === previous) service.category = name;
      }
      return group;
    });
    return updated ? jsonResponse(updated) : errorResponse(404, 'group-not-found');
  }

  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'group-not-found');
    const deleted = store.mutate((state) => {
      const index = state.groups.findIndex((g) => g.id === id);
      if (index < 0) return false;
      const [removed] = state.groups.splice(index, 1);
      const serviceIds = state.services
        .filter((s) => s.category === removed!.name)
        .map((s) => s.id);
      for (const sid of serviceIds) cascadeDeleteService(state, sid);
      state.pages = recomputePageCounts(state);
      return true;
    });
    return deleted ? jsonResponse({ deleted: true }) : errorResponse(404, 'group-not-found');
  }

  match = matchPath('/api/groups/:id/columns', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-columns');
    const columns =
      body.columns === null ||
      (typeof body.columns === 'number' && body.columns >= 1 && body.columns <= 6)
        ? body.columns
        : undefined;
    if (columns === undefined) return errorResponse(400, 'invalid-columns');
    const updated = store.mutate((state) => {
      const group = state.groups.find((g) => g.id === id);
      if (!group) return null;
      group.columns = columns;
      return group;
    });
    return updated ? jsonResponse(updated) : errorResponse(404, 'group-not-found');
  }

  match = matchPath('/api/groups/:id/page', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body) || typeof body.pageId !== 'number')
      return errorResponse(400, 'invalid-body');
    const targetPageId = body.pageId;
    const ok = store.mutate((state) => {
      const group = state.groups.find((g) => g.id === id);
      if (!group || !state.pages.some((p) => p.id === targetPageId)) return false;
      group.pageId = targetPageId;
      state.pages = recomputePageCounts(state);
      return true;
    });
    return ok ? emptyResponse(204) : errorResponse(404, 'group-not-found');
  }

  if (method === 'POST' && pathname === '/api/pages') {
    if (!isRecord(body)) return errorResponse(400, 'invalid-page-name');
    const name = str(body.name);
    if (!name) return errorResponse(400, 'invalid-page-name');
    const pages = store.mutate((state) => {
      const pageId = store.allocateId();
      state.pages.push({ id: pageId, name, position: state.pages.length, groups: 0, widgets: 0 });
      const summaryStart = store.allocateId();
      const summaryWidgets = buildSummaryPageWidgets(pageId, summaryStart);
      state.nextId = summaryStart + summaryWidgets.length + 1;
      state.pageWidgets.push(...summaryWidgets);
      state.pages = recomputePageCounts(state);
      return state.pages;
    });
    return jsonResponse(pages, 201);
  }

  if (method === 'PUT' && pathname === '/api/pages/order') {
    if (!isRecord(body) || !Array.isArray(body.ids))
      return errorResponse(400, 'invalid-page-order');
    const pages = store.mutate((state) => {
      const ids = body.ids as number[];
      for (const [index, pageId] of ids.entries()) {
        const page = state.pages.find((p) => p.id === pageId);
        if (page) page.position = index;
      }
      state.pages.sort((a, b) => a.position - b.position);
      return state.pages;
    });
    return jsonResponse(pages);
  }

  match = matchPath('/api/pages/:id', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-page-name');
    const name = str(body.name);
    if (!name) return errorResponse(400, 'invalid-page-name');
    const pages = store.mutate((state) => {
      const page = state.pages.find((p) => p.id === id);
      if (!page) return null;
      page.name = name;
      return state.pages;
    });
    return pages ? jsonResponse(pages) : errorResponse(404, 'page-not-found');
  }

  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'page-not-found');
    const moveTo = parsePositiveId(searchParams.get('moveTo') ?? undefined);
    const pages = store.mutate((state) => {
      if (state.pages.length <= 1) return 'last';
      const index = state.pages.findIndex((p) => p.id === id);
      if (index < 0) return null;
      state.pages.splice(index, 1);
      const fallbackId =
        moveTo && state.pages.some((p) => p.id === moveTo) ? moveTo : state.pages[0]!.id;
      for (const group of state.groups) {
        if (group.pageId === id) group.pageId = fallbackId;
      }
      state.pageWidgets = state.pageWidgets.filter((w) => w.pageId !== id);
      state.summaryLayouts = state.summaryLayouts.filter((l) => l.pageId !== id);
      state.pages = recomputePageCounts(state);
      return state.pages;
    });
    if (pages === 'last') return errorResponse(409, 'last-page');
    return pages ? jsonResponse(pages) : errorResponse(404, 'page-not-found');
  }

  match = matchPath('/api/pages/:id/summary-layout', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-summary-layout');
    const saved = store.mutate((state) => {
      if (!state.pages.some((p) => p.id === id)) return null;
      const existing = state.summaryLayouts.find((l) => l.pageId === id);
      const nextRev = (existing?.revision ?? 0) + 1;
      const layout = {
        pageId: id,
        revision: nextRev,
        desktop: Array.isArray(body.desktop) ? body.desktop : null,
        phone: Array.isArray(body.phone) ? body.phone : null,
      };
      if (existing) Object.assign(existing, layout);
      else state.summaryLayouts.push(layout);
      return layout;
    });
    return saved ? jsonResponse(saved) : errorResponse(404, 'page-not-found');
  }

  if (method === 'POST' && pathname === '/api/page-widgets') {
    if (!isRecord(body) || typeof body.type !== 'string')
      return errorResponse(400, 'invalid-widget');
    const created = store.mutate((state) => {
      const pageId =
        typeof body.pageId === 'number' && state.pages.some((p) => p.id === body.pageId)
          ? body.pageId
          : (state.pages[0]?.id ?? 0);
      const widget = {
        id: store.allocateId(),
        pageId,
        type: body.type as string,
        name: str(body.name),
        config: body.config ?? {},
        connectionId: typeof body.connectionId === 'number' ? body.connectionId : null,
        position: state.pageWidgets.filter((w) => w.pageId === pageId).length,
        version: 1,
        size: (body.size === 'wide' ? 'wide' : 'normal') as 'normal' | 'wide',
      };
      state.pageWidgets.push(widget);
      state.pages = recomputePageCounts(state);
      return widget;
    });
    return jsonResponse(created, 201);
  }

  if (method === 'PUT' && pathname === '/api/page-widgets/order') {
    if (!isRecord(body) || !Array.isArray(body.ids)) return errorResponse(400, 'invalid-order');
    const widgets = store.mutate((state) => {
      const ids = body.ids as number[];
      for (const [index, widgetId] of ids.entries()) {
        const widget = state.pageWidgets.find((w) => w.id === widgetId);
        if (widget) widget.position = index;
      }
      return state.pageWidgets;
    });
    return jsonResponse(widgets);
  }

  match = matchPath('/api/page-widgets/:id', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-widget');
    const updated = store.mutate((state) => {
      const widget = state.pageWidgets.find((w) => w.id === id);
      if (!widget) return null;
      if (typeof body.name === 'string') widget.name = body.name.trim();
      if (body.config !== undefined) widget.config = body.config;
      if (body.size === 'normal' || body.size === 'wide') widget.size = body.size;
      if (typeof body.pageId === 'number' && state.pages.some((p) => p.id === body.pageId))
        widget.pageId = body.pageId;
      state.pages = recomputePageCounts(state);
      return widget;
    });
    return updated ? jsonResponse(updated) : errorResponse(404, 'widget-not-found');
  }

  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'widget-not-found');
    const ok = store.mutate((state) => {
      const index = state.pageWidgets.findIndex((w) => w.id === id);
      if (index < 0) return false;
      state.pageWidgets.splice(index, 1);
      state.pages = recomputePageCounts(state);
      return true;
    });
    return ok ? emptyResponse(204) : errorResponse(404, 'widget-not-found');
  }

  if (method === 'POST' && pathname === '/api/link-types') {
    if (!isRecord(body)) return errorResponse(400, 'invalid-link-type');
    const name = str(body.name);
    if (!name) return errorResponse(400, 'invalid-link-type');
    const created = store.mutate((state) => {
      const item = {
        id: store.allocateId(),
        name,
        color: (typeof body.color === 'string' ? body.color : 'neutral') as LinkColor,
        uses: 0,
      };
      state.linkTypes.push(item);
      return item;
    });
    return jsonResponse(created, 201);
  }

  return null;
}

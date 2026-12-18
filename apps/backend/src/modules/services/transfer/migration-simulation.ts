import {
  fitsTransfer,
  MAX_TRANSFER_BODY_BYTES,
  MAX_TRANSFER_CHARS,
  type ImportPlan,
} from '@homora/shared';
import { NOT_CARRIED, type MigrationSimulation } from '@homora/contracts';
import { parseTransfer } from './parser.js';
import { planImport } from './planner.js';
import type { ImportDocument } from './types.js';

export type SimulationDestination = { kind: 'empty' } | { kind: 'file'; content: string };
type Item = MigrationSimulation['items'][number];
type Counts = MigrationSimulation['counts']['source'];

const MAX_ITEMS = 300;
const MAX_COLLISIONS = 100;

const countsOf = (document: ImportDocument): Counts => ({
  groups: document.groups.length,
  services: document.groups.reduce((sum, group) => sum + group.services.length, 0),
  pages: document.pages?.length ?? 0,
  widgets: document.widgets?.length ?? 0,
  heartbeats: document.heartbeats?.length ?? 0,
});

const nothing: ImportDocument = { groups: [] };

/** What the destination file already holds, as the planner wants to know it. */
function existingOf(document: ImportDocument) {
  const perPage = new Map<string, number>();
  for (const widget of document.widgets ?? []) {
    const key = widget.page.toLocaleLowerCase();
    perPage.set(key, (perPage.get(key) ?? 0) + 1);
  }
  return {
    heartbeats: (document.heartbeats ?? []).map((heartbeat) => heartbeat.name),
    groups: document.groups.map((group) => group.name),
    services: document.groups.flatMap((group) =>
      group.services.map((service) => ({
        category: group.name,
        name: service.name,
        url: service.url,
        alias: service.alias ?? null,
      })),
    ),
    pages: document.pages ?? [],
    widgetCount: document.widgets?.length ?? 0,
    pageWidgets: perPage,
  };
}

function itemsOf(plan: ImportPlan, source: ImportDocument): Item[] {
  const needsConsent = new Set(
    source.groups.flatMap((group) =>
      group.services
        .filter((service) => service.allowPrivate === true)
        .map((service) => `${group.name}\n${service.url}\n${service.name}`),
    ),
  );
  return [
    ...plan.pages
      .filter((page) => page.status !== 'existing')
      .map((page): Item => {
        if (page.status === 'no-room')
          return { kind: 'page', name: page.name, outcome: 'pending', reason: 'page-limit' };
        return { kind: 'page', name: page.name, outcome: 'preserved', reason: 'new' };
      }),
    ...plan.groups
      .filter((group) => group.status === 'new')
      .map((group): Item => ({
        kind: 'group',
        name: group.name,
        outcome: 'preserved',
        reason: 'new',
      })),
    ...plan.services.map((service): Item => {
      if (service.status === 'duplicate')
        return { kind: 'card', name: service.name, outcome: 'omitted', reason: 'already-there' };
      return needsConsent.has(`${service.group}\n${service.url}\n${service.name}`)
        ? { kind: 'card', name: service.name, outcome: 'pending', reason: 'private-network' }
        : { kind: 'card', name: service.name, outcome: 'preserved', reason: 'new' };
    }),
    ...plan.widgets.map((widget): Item =>
      widget.status === 'new'
        ? { kind: 'widget', name: widget.name, outcome: 'preserved', reason: 'new' }
        : { kind: 'widget', name: widget.name, outcome: 'omitted', reason: 'widget-skipped' },
    ),
    ...(plan.heartbeats ?? []).map((heartbeat): Item =>
      heartbeat.status === 'new'
        ? { kind: 'heartbeat', name: heartbeat.name, outcome: 'preserved', reason: 'new' }
        : { kind: 'heartbeat', name: heartbeat.name, outcome: 'omitted', reason: 'already-there' },
    ),
  ];
}

const blockedCounts: Counts = { groups: 0, services: 0, pages: 0, widgets: 0, heartbeats: 0 };

/** The destination file sent for the simulation cannot be used; the caller answers 400. */
export class SimulationInputError extends Error {}

/**
 * Plans importing this installation's own export file into a destination, with the code a real
 * import uses, and says how every portable item would end. Pure: it reads two strings and writes
 * nothing. The destination file is untrusted data, parsed under the same budgets as an import.
 */
export function simulateMigration(
  sourceFile: string,
  destination: SimulationDestination,
): MigrationSimulation {
  const fits = fitsTransfer(sourceFile);
  const request = {
    bytes: Buffer.byteLength(sourceFile),
    chars: sourceFile.length,
    maxBytes: MAX_TRANSFER_BODY_BYTES,
    maxChars: MAX_TRANSFER_CHARS,
    fits,
    blocked: !fits,
  };
  const base = {
    destination: destination.kind,
    notCarried: [...NOT_CARRIED],
    request,
  };
  if (!fits)
    return {
      ...base,
      counts: {
        source: blockedCounts,
        destinationBefore: blockedCounts,
        destinationAfter: blockedCounts,
      },
      totals: { preserved: 0, omitted: 0, pending: 0 },
      items: [],
      itemsTruncated: false,
      collisions: [],
      pages: [],
      unlinked: [],
      issues: [],
    };
  const parsed = parseTransfer(sourceFile);
  const source = parsed.document;
  let target = nothing;
  if (destination.kind === 'file') {
    if (!fitsTransfer(destination.content))
      throw new SimulationInputError('Destination file is too large.');
    const read = parseTransfer(destination.content);
    if (read.issues.some((issue) => issue.severity === 'error'))
      throw new SimulationInputError('Destination file is not a readable Homora export.');
    target = read.document;
  }
  const plan = planImport(parsed, existingOf(target));
  const items = itemsOf(plan, source);
  const before = countsOf(target);
  const incoming = countsOf(source);
  const collisions: MigrationSimulation['collisions'] = [
    ...plan.services
      .filter((service) => service.status === 'duplicate')
      .map((service) => ({ kind: 'card' as const, name: service.name, group: service.group })),
    ...plan.groups
      .filter((group) => group.status === 'existing')
      .map((group) => ({ kind: 'group' as const, name: group.name, group: null })),
    ...plan.pages
      .filter((page) => page.status === 'existing')
      .map((page) => ({ kind: 'page' as const, name: page.name, group: null })),
  ];
  return {
    ...base,
    counts: {
      source: incoming,
      destinationBefore: before,
      destinationAfter: {
        groups: before.groups + plan.summary.newGroups,
        services: before.services + plan.summary.newServices,
        pages: before.pages + plan.summary.newPages,
        widgets: before.widgets + plan.summary.newWidgets,
        heartbeats: before.heartbeats + (plan.summary.newHeartbeats ?? 0),
      },
    },
    totals: {
      preserved: items.filter((item) => item.outcome === 'preserved').length,
      omitted: items.filter((item) => item.outcome === 'omitted').length,
      pending: items.filter((item) => item.outcome === 'pending').length,
    },
    items: items.slice(0, MAX_ITEMS),
    itemsTruncated: items.length > MAX_ITEMS,
    collisions: collisions.slice(0, MAX_COLLISIONS),
    pages: plan.pages,
    unlinked: (source.widgets ?? [])
      .filter((widget) => widget.source !== undefined)
      .map((widget) => ({
        kind: 'widget-connection' as const,
        name: widget.name,
        page: widget.page,
      })),
    issues: plan.issues,
  };
}

import {
  MAX_PAGE_WIDGETS,
  MAX_PAGES,
  nameKey,
  MAX_WIDGETS_PER_PAGE,
  PORTABLE_ICON,
  samePageName,
} from '@homora/shared';
import {
  isSummaryWidgetType,
  summaryWidgets,
  type SummaryWidgetType,
} from '@homora/widgets/summary';
import { isPortableWidget } from '@homora/widgets';
import { resolveWidget } from '@homora/integrations';
import type { ImportPlan, ParsedImport } from './types.js';

type Existing = {
  heartbeats?: string[];
  groups: string[];
  services: { category: string; name: string; url: string; alias?: string | null }[];
  pages?: string[];
  /** Widgets in the installation once the import has replaced the Summaries it describes. */
  widgetCount?: number;
  /** Widgets each existing page holds when the import adds its own, by lower-cased page name. */
  pageWidgets?: Map<string, number>;
  /** Widgets a new page starts with unless the file describes its Summary, and the pages it does. */
  seededWidgets?: number;
  describedPages?: Set<string>;
  /** Lower-cased name of the page that receives every widget, when the person chose one. */
  targetPage?: string;
  /** Summary widgets an import must not add again, as `summaryWidgetKey`s. */
  summaryWidgets?: Set<string>;
  /** Whether an uploaded icon the file names is here; without it none is. */
  hasIcon?: (icon: string) => boolean;
};

const cardKey = (group: string, name: string, url: string) => `${group}\n${url}\n${nameKey(name)}`;

/** Compares file with current configuration. Additive only: nothing is overwritten or deleted. */
/** Two Summary widgets are the same when a page would show the same thing twice. */
export const summaryWidgetKey = (
  page: string,
  widget: { type: SummaryWidgetType; name: string; config: unknown },
) =>
  [
    nameKey(page),
    widget.type,
    widget.name,
    JSON.stringify(summaryWidgets[widget.type].parseConfig(widget.config)),
  ].join('\n');

export function planImport(parsed: ParsedImport, existing: Existing): ImportPlan {
  const issues = [...parsed.issues];
  const knownHeartbeats = new Set(
    (existing.heartbeats ?? []).map((name) => name.toLocaleLowerCase()),
  );
  const plannedHeartbeats = parsed.document.heartbeats?.map((heartbeat, index) => {
    const key = heartbeat.name.toLocaleLowerCase();
    const duplicate = knownHeartbeats.has(key);
    if (duplicate)
      issues.push({
        path: `heartbeats[${index}]`,
        code: 'heartbeat-duplicate',
        severity: 'warning',
      });
    knownHeartbeats.add(key);
    return { name: heartbeat.name, status: duplicate ? ('duplicate' as const) : ('new' as const) };
  });
  const knownGroups = new Set(existing.groups);
  const seenGroups = new Set<string>();
  // A card is the same one when group, address and name agree, so two cards that share a group and
  // an address stay two. A stored card with that group and address but another name, and no
  // counterpart in the file, is taken as the same card renamed here rather than added again.
  const fileCardKeys = new Set(
    parsed.document.groups.flatMap((group) =>
      group.services.map((service) => cardKey(group.name, service.name, service.url)),
    ),
  );
  const existingKeys = new Set<string>();
  const renamedHere = new Map<string, number>();
  for (const stored of existing.services) {
    const key = cardKey(stored.category, stored.name, stored.url);
    if (fileCardKeys.has(key)) {
      existingKeys.add(key);
      continue;
    }
    const address = `${stored.category}\n${stored.url}`;
    renamedHere.set(address, (renamedHere.get(address) ?? 0) + 1);
  }
  const fileKeys = new Set<string>();
  const aliases = new Set(existing.services.flatMap((s) => (s.alias ? [s.alias] : [])));
  const groups: ImportPlan['groups'] = [];
  const knownPages = existing.pages ?? [];
  const pages: ImportPlan['pages'] = [];
  // With a destination page chosen, everything goes there and no page is created.
  const wantedPages =
    existing.targetPage === undefined
      ? [
          ...(parsed.document.pages ?? []),
          ...(parsed.document.widgets ?? []).map((widget) => widget.page),
          ...parsed.document.groups.flatMap((group) => (group.page ? [group.page] : [])),
        ]
      : [];
  for (const name of wantedPages)
    if (!pages.some((page) => samePageName(page.name, name)))
      pages.push({
        name,
        status: knownPages.some((known) => samePageName(known, name)) ? 'existing' : 'new',
      });
  // Several stored pages that differ only by case or accent: say so instead of guessing.
  for (const page of pages)
    if (knownPages.filter((known) => samePageName(known, page.name)).length > 1)
      issues.push({ path: `pages.${page.name}`, code: 'page-name-collision', severity: 'warning' });
  // Pages beyond the installation's limit are not created; say so before anything is written.
  let freePages = existing.targetPage === undefined ? MAX_PAGES - knownPages.length : Infinity;
  for (const page of pages) {
    if (page.status !== 'new') continue;
    if (freePages > 0) freePages -= 1;
    else {
      page.status = 'no-room';
      issues.push({ path: `pages.${page.name}`, code: 'page-limit', severity: 'warning' });
    }
  }
  const noRoom = new Set(
    pages.filter((page) => page.status === 'no-room').map((page) => nameKey(page.name)),
  );
  const services: ImportPlan['services'] = [];
  parsed.document.groups.forEach((group, groupIndex) => {
    if (!seenGroups.has(group.name)) {
      seenGroups.add(group.name);
      groups.push({
        name: group.name,
        status: knownGroups.has(group.name) ? 'existing' : 'new',
        ...(group.page ? { page: group.page } : {}),
      });
    }
    group.services.forEach((service, index) => {
      const key = cardKey(group.name, service.name, service.url);
      const repeated = fileKeys.has(key);
      if (repeated)
        issues.push({
          path: `groups[${groupIndex}].services[${index}]`,
          code: 'duplicate-in-file',
          severity: 'warning',
        });
      fileKeys.add(key);
      const address = `${group.name}\n${service.url}`;
      const renamed = !repeated && !existingKeys.has(key) && (renamedHere.get(address) ?? 0) > 0;
      if (renamed) {
        renamedHere.set(address, (renamedHere.get(address) ?? 0) - 1);
        issues.push({
          path: `groups[${groupIndex}].services[${index}]`,
          code: 'service-name-differs',
          severity: 'warning',
        });
      }
      const isNew = !repeated && !renamed && !existingKeys.has(key);
      const alias =
        isNew && service.alias && !aliases.has(service.alias) ? service.alias : undefined;
      if (isNew && service.alias && !alias)
        issues.push({
          path: `groups[${groupIndex}].services[${index}].alias`,
          code: 'alias-conflict',
          severity: 'warning',
        });
      if (alias) aliases.add(alias);
      if (isNew && PORTABLE_ICON.test(service.icon) && !existing.hasIcon?.(service.icon))
        issues.push({
          path: `groups[${groupIndex}].services[${index}].icon`,
          code: 'icon-missing',
          severity: 'warning',
        });
      services.push({
        ...(alias ? { alias } : {}),
        group: group.name,
        name: service.name,
        url: service.url,
        status: isNew ? 'new' : 'duplicate',
      });
    });
  });
  parsed.document.heartbeats?.forEach((heartbeat, index) => {
    if (!heartbeat.service || plannedHeartbeats?.[index]?.status !== 'new') return;
    const { category, url } = heartbeat.service;
    const matchingExisting = existing.services.filter(
      (service) => service.category === category && service.url === url,
    ).length;
    const willCreate = services.some(
      (service) => service.group === category && service.url === url && service.status === 'new',
    );
    if (matchingExisting + Number(willCreate) !== 1)
      issues.push({
        path: `heartbeats[${index}].service`,
        code: 'heartbeat-service-missing',
        severity: 'warning',
      });
  });
  // Each page holds at most MAX_WIDGETS_PER_PAGE: count what it has and what a new page starts with.
  const held = new Map(existing.pageWidgets ?? []);
  let installed = existing.widgetCount ?? 0;
  if (existing.targetPage === undefined)
    for (const page of pages) {
      const key = nameKey(page.name);
      if (page.status !== 'new' || held.has(key)) continue;
      const seeded = existing.describedPages?.has(key) ? 0 : (existing.seededWidgets ?? 0);
      held.set(key, seeded);
      installed += seeded;
    }
  const widgets = (parsed.document.widgets ?? []).map((widget, index) => {
    const portable = isPortableWidget(resolveWidget(widget.type));
    // A page keeps the Summary widgets it already has instead of receiving them again.
    const { type } = widget;
    const repeated =
      isSummaryWidgetType(type) &&
      existing.summaryWidgets?.has(summaryWidgetKey(widget.page, { ...widget, type }));
    const destination = existing.targetPage ?? nameKey(widget.page);
    const pageMissing = existing.targetPage === undefined && noRoom.has(destination);
    const canCreate =
      portable &&
      !pageMissing &&
      !repeated &&
      (held.get(destination) ?? 0) < MAX_WIDGETS_PER_PAGE &&
      installed < MAX_PAGE_WIDGETS;
    if (canCreate) {
      held.set(destination, (held.get(destination) ?? 0) + 1);
      installed += 1;
    } else if (portable && !repeated)
      issues.push({
        path: `widgets[${index}]`,
        code: pageMissing ? 'widget-page-limit' : 'widget-limit',
        severity: 'warning',
      });
    return {
      page: widget.page,
      name: widget.name,
      type: widget.type,
      status: canCreate ? ('new' as const) : ('skipped' as const),
    };
  });
  return {
    ...(plannedHeartbeats ? { heartbeats: plannedHeartbeats } : {}),
    widgets,
    groups,
    pages,
    services,
    issues,
    summary: {
      ...(plannedHeartbeats
        ? {
            newHeartbeats: plannedHeartbeats.filter((heartbeat) => heartbeat.status === 'new')
              .length,
          }
        : {}),
      newGroups: groups.filter((g) => g.status === 'new').length,
      newPages: pages.filter((page) => page.status === 'new').length,
      newWidgets: widgets.filter((widget) => widget.status === 'new').length,
      newServices: services.filter((s) => s.status === 'new').length,
      duplicates: services.filter((s) => s.status === 'duplicate').length,
      errors: issues.filter((i) => i.severity === 'error').length,
      warnings: issues.filter((i) => i.severity === 'warning').length,
    },
  };
}

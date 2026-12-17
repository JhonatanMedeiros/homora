import { isPortableWidget } from '@homora/widgets';
import { isSummaryWidgetType, summaryWidgetTypes } from '@homora/widgets/summary';
import { resolveWidget } from '@homora/integrations';
import { createServiceAttention } from './service-attention.js';
import { createPortableIcons } from '../icons/index.js';
import { createSummaryLayouts, createPageWidgetStore } from '../pages/index.js';
import { count, eq, ne, notInArray, or } from 'drizzle-orm';
import {
  integrationInstances,
  pageWidgets,
  pages,
  servicePins,
  summaryLayoutItems,
  syncDatabase,
} from '@homora/db';
import type { DatabaseSync } from 'node:sqlite';
import {
  MAX_PAGES,
  nameKey,
  validateService,
  type CheckType,
  type Service,
  type ServiceLink,
  type SummaryDesktopItem,
  type SummaryPhoneItem,
} from '@homora/shared';
import {
  planImport,
  type ImportPlan,
  type ParsedImport,
  type PortableSummaryItem,
  type PortableSummaryLayout,
  type PortableWidget,
  type PortableHeartbeat,
  summaryWidgetKey,
} from './transfer/index.js';

type ServiceRow = Omit<
  Service,
  'position' | 'allowPrivate' | 'checkInsecure' | 'checkType' | 'checkInterval'
> & {
  position: number;
  allowPrivate: number | boolean;
  checkInsecure: number | boolean;
  checkType: CheckType;
  checkInterval: number | null;
};

type Group = {
  id: number;
  name: string;
  position: number;
  columns: number | null;
  pageId: number | null;
};

export function createConfigurationTransfer({
  sqlite,
  heartbeatTransfer,
  transaction,
  selectServices,
  selectGroups,
  ensureGroup,
  nextServicePosition,
  bumpVersion,
  version,
  selectLinks,
  writeLinks,
  ensureType,
}: {
  sqlite: DatabaseSync;
  heartbeatTransfer: {
    names: () => string[];
    import: (
      items: readonly PortableHeartbeat[],
      plan: readonly { status: 'new' | 'duplicate' }[],
      now: number,
    ) => number;
  };
  transaction: <T>(work: () => T) => T;
  selectServices: () => ServiceRow[];
  selectGroups: () => Group[];
  ensureGroup: (name: string, columns?: number | null, pageId?: number) => void;
  nextServicePosition: (category: string) => number;
  bumpVersion: () => void;
  version: () => number;
  selectLinks: () => Map<number, ServiceLink[]>;
  writeLinks: (id: number, links: unknown) => void;
  ensureType: (name: unknown, color: unknown) => number | null;
}) {
  const db = syncDatabase(sqlite);
  const icons = createPortableIcons(sqlite);
  const widgetStore = createPageWidgetStore(sqlite);
  /** The Summary widgets a page holds, as `summaryWidgetKey`s. */
  const summaryKeysOf = (pageId: number, page: string) =>
    widgetStore
      .list(pageId)
      .flatMap(({ type, name, config }) =>
        isSummaryWidgetType(type)
          ? [summaryWidgetKey(page, { type, name, config: JSON.parse(config) })]
          : [],
      );
  /**
   * How an import treats each page's Summary. A page is untouched while it holds only unnamed
   * Summary widgets without options and no arrangement of its own.
   */
  const orderedPages = () =>
    db
      .select({ id: pages.id, name: pages.name })
      .from(pages)
      .orderBy(pages.position, pages.id)
      .all();
  const widgetCount = () => db.select({ n: count() }).from(pageWidgets).get()?.n ?? 0;
  /**
   * What the planner needs to budget each page: what it holds after the file's Summary replaces
   * the untouched one, what a new page starts with, and where the widgets are going. Preview and
   * write both ask here, so the preview promises exactly what the write can keep.
   */
  function widgetRoom(summary: ReturnType<typeof summaryState>, onlyPage?: number) {
    const rows = orderedPages();
    const held = new Map<number, { total: number; summaries: number }>();
    for (const widget of db
      .select({ pageId: pageWidgets.pageId, type: pageWidgets.type })
      .from(pageWidgets)
      .all()) {
      const entry = held.get(widget.pageId) ?? { total: 0, summaries: 0 };
      entry.total += 1;
      if (isSummaryWidgetType(widget.type)) entry.summaries += 1;
      held.set(widget.pageId, entry);
    }
    let removed = 0;
    const pageCounts = new Map<string, number>();
    for (const row of rows) {
      const entry = held.get(row.id) ?? { total: 0, summaries: 0 };
      const replaced = summary.replace.includes(row.id) ? entry.summaries : 0;
      removed += replaced;
      pageCounts.set(nameKey(row.name), entry.total - replaced);
    }
    const targetRow = rows.find((row) => row.id === onlyPage);
    const target = targetRow && nameKey(targetRow.name);
    return {
      widgetCount: widgetCount() - removed,
      pageWidgets: pageCounts,
      seededWidgets: summaryWidgetTypes.length,
      describedPages: summary.described,
      ...(target === undefined ? {} : { targetPage: target }),
    };
  }
  function summaryState(parsed: ParsedImport, onlyPage?: number) {
    const pageRows = db.select({ id: pages.id, name: pages.name }).from(pages).all();
    const touched = new Set(
      db
        .select({ id: pageWidgets.pageId })
        .from(pageWidgets)
        .where(
          or(
            notInArray(pageWidgets.type, [...summaryWidgetTypes]),
            ne(pageWidgets.name, ''),
            ne(pageWidgets.config, '{}'),
          ),
        )
        .union(db.select({ id: summaryLayoutItems.pageId }).from(summaryLayoutItems))
        .all()
        .map((row) => row.id),
    );
    /** Pages whose Summary widgets the file lists, by lower-cased name. */
    const described = new Set(
      parsed.document.hasSummaryWidgets && onlyPage === undefined
        ? (parsed.document.widgets ?? [])
            .filter((widget) => isSummaryWidgetType(widget.type))
            .map((widget) => nameKey(widget.page))
        : [],
    );
    /** Whether the file would leave the page with another set of widgets or arrange them. */
    const changes = (pageId: number, name: string) => {
      const there = (parsed.document.widgets ?? []).flatMap((widget) => {
        const { type } = widget;
        return nameKey(widget.page) === name && isSummaryWidgetType(type)
          ? [summaryWidgetKey(name, { ...widget, type })]
          : [];
      });
      return (
        summaryKeysOf(pageId, name).sort().join() !== there.sort().join() ||
        (parsed.document.summaryLayouts ?? []).some((layout) => nameKey(layout.page) === name)
      );
    };
    const replace: number[] = [];
    const keep = new Set<string>();
    for (const page of pageRows) {
      const name = nameKey(page.name);
      if (described.has(name) && !touched.has(page.id) && changes(page.id, name)) {
        replace.push(page.id);
        continue;
      }
      for (const key of summaryKeysOf(page.id, page.name)) keep.add(key);
    }
    // A new page that the file does not describe receives the usual widgets first.
    const known = new Set(pageRows.map((page) => nameKey(page.name)));
    for (const widget of parsed.document.widgets ?? []) {
      const page = nameKey(widget.page);
      const { type } = widget;
      // It comes with the usual widgets, without options.
      if (!known.has(page) && !described.has(page) && isSummaryWidgetType(type))
        keep.add(summaryWidgetKey(page, { type, name: '', config: {} }));
    }
    return { described, replace, touched, keep };
  }
  return {
    /** Groups and cards in current order, for export. */
    exportData() {
      const pageNames = new Map(orderedPages().map((row) => [row.id, row.name]));
      // Layouts name widgets by their position in the exported list.
      const exported = new Map<number, number>();
      const widgets = db
        .select({
          id: pageWidgets.id,
          type: pageWidgets.type,
          name: pageWidgets.name,
          config: pageWidgets.config,
          size: pageWidgets.size,
          page: pages.name,
          sourceName: integrationInstances.name,
        })
        .from(pageWidgets)
        .innerJoin(pages, eq(pages.id, pageWidgets.pageId))
        .leftJoin(integrationInstances, eq(integrationInstances.id, pageWidgets.connectionId))
        .where(eq(pageWidgets.version, 1))
        .orderBy(pages.position, pageWidgets.position, pageWidgets.id)
        .all()
        .flatMap<PortableWidget & { id: number }>((row) => {
          let raw: unknown;
          try {
            raw = JSON.parse(row.config);
          } catch {
            // A widget whose saved config is not JSON cannot be exported; it is left out.
            return [];
          }
          const definition = resolveWidget(row.type);
          if (definition && isPortableWidget(definition)) {
            const parsed = definition.parseConfig(raw);
            const config = parsed === null ? null : (definition.portableConfig?.(parsed) ?? parsed);
            return config === null
              ? []
              : [
                  {
                    id: row.id,
                    page: row.page,
                    type: row.type,
                    name: row.name,
                    config,
                    ...(row.size === 'wide' ? { size: 'wide' } : {}),
                  },
                ];
          }
          if (!definition?.source || row.sourceName === null) return [];
          return [
            {
              id: row.id,
              page: row.page,
              type: row.type,
              name: row.name,
              config: {},
              ...(row.size === 'wide' ? { size: 'wide' } : {}),
              source: { type: row.type, name: row.sourceName },
            },
          ];
        })
        .map(({ id, ...widget }, index) => {
          exported.set(id, index);
          return widget;
        });
      const portable = (items: (SummaryDesktopItem | SummaryPhoneItem)[]) =>
        items.flatMap<PortableSummaryItem>(({ widgetId, ...item }) => {
          const widget = exported.get(widgetId);
          return widget === undefined ? [] : [{ ...item, widget }];
        });
      const summaryLayouts = createSummaryLayouts(sqlite)
        .list()
        .flatMap<PortableSummaryLayout>(({ pageId, desktop, phone }) => {
          const page = pageNames.get(pageId);
          if (!page || (!desktop && !phone)) return [];
          return [
            {
              page,
              ...(desktop ? { desktop: portable(desktop) } : {}),
              ...(phone ? { phone: portable(phone) } : {}),
            },
          ];
        });
      return {
        pages: [...pageNames.values()],
        widgets,
        summaryLayouts,
        groups: selectGroups().map((group) =>
          Object.assign({}, group, {
            page: group.pageId === null ? undefined : pageNames.get(group.pageId),
          }),
        ),
        services: (() => {
          const links = selectLinks();
          const pins = new Set(
            db
              .select({ id: servicePins.serviceId })
              .from(servicePins)
              .all()
              .map((row) => row.id),
          );
          return selectServices().map(({ checkInsecure, ...row }) => {
            // A TLS exception must be granted again after import.
            void checkInsecure;
            return Object.assign({}, row, {
              pinned: pins.has(row.id),
              icon: icons.toFile(row.icon ?? ''),
              allowPrivate: Boolean(row.allowPrivate),
              links: links.get(row.id) ?? [],
            });
          }) as Service[];
        })(),
      };
    },
    /** Previews an import without persisting anything. */
    previewImport(parsed: ParsedImport, pageId?: number) {
      const rows = selectServices();
      const summary = summaryState(parsed, pageId);
      return {
        version: version(),
        plan: planImport(parsed, {
          heartbeats: heartbeatTransfer.names(),
          ...widgetRoom(summary, pageId),
          summaryWidgets: summary.keep,
          groups: selectGroups().map((group) => group.name),
          services: rows.map((row) => ({
            category: row.category,
            name: row.name,
            url: row.url,
            alias: row.alias,
          })),
          pages: orderedPages().map((page) => page.name),
          hasIcon: (icon) => icons.fromFile(icon) !== null,
        }),
      };
    },
    /**
     * Applies an import in a single transaction, recalculating the plan against current
     * state. Only adds groups and cards; private network authorization is retained from the file
     * only if `keepPrivate` is true; `grantPrivate` (explicit choice during review) authorizes all new cards. `expectedVersion` rejects application if configuration
     * changed after the preview.
     */
    applyImport(
      parsed: ParsedImport,
      options: {
        keepPrivate: boolean;
        grantPrivate?: boolean;
        expectedVersion?: number;
        guard?: () => boolean;
        /** Put every new group on this page instead of the pages named in the file. */
        pageId?: number;
      },
    ):
      | { status: 'stale' }
      | {
          status: 'applied';
          plan: ImportPlan;
          created: number;
          widgetsCreated: number;
          heartbeatsCreated: number;
        } {
      return transaction(() => {
        const current = version();
        if (
          (options.expectedVersion !== undefined && options.expectedVersion !== current) ||
          (options.guard && !options.guard())
        )
          return { status: 'stale' as const };
        const existingPages = orderedPages();
        const groupsBefore = selectGroups().length;
        if (
          options.pageId !== undefined &&
          !existingPages.some((page) => page.id === options.pageId)
        )
          return { status: 'stale' as const };
        // Which pages hand their Summary over to the file is decided before anything is added.
        const summary = summaryState(parsed, options.pageId);
        const plan = planImport(parsed, {
          heartbeats: heartbeatTransfer.names(),
          summaryWidgets: summary.keep,
          ...widgetRoom(summary, options.pageId),
          groups: selectGroups().map((group) => group.name),
          services: selectServices().map((row) => ({
            category: row.category,
            name: row.name,
            url: row.url,
            alias: row.alias,
          })),
          pages: existingPages.map((page) => page.name),
          hasIcon: (icon) => icons.fromFile(icon) !== null,
        });
        // Pages the file asks for are created while there is room; the rest fall back to the first page.
        const pageIds = new Map(existingPages.map((page) => [nameKey(page.name), page.id]));
        if (options.pageId === undefined) {
          let pageCount = existingPages.length;
          for (const page of plan.pages) {
            const key = nameKey(page.name);
            if (pageIds.has(key)) continue;
            // Already reported by the plan: this page is not created.
            if (page.status === 'no-room' || pageCount >= MAX_PAGES) continue;
            const created = sqlite
              .prepare(
                'INSERT INTO pages(name,position) VALUES(?,(SELECT COALESCE(MAX(position),-1)+1 FROM pages))',
              )
              .run(page.name);
            const createdId = Number(created.lastInsertRowid);
            // Unless the file brings the page's widgets, it starts with the usual Summary.
            if (!summary.described.has(key)) widgetStore.seedSummary(createdId);
            pageIds.set(key, createdId);
            pageCount += 1;
          }
        }
        const insertMonitor = sqlite.prepare(
          'INSERT INTO monitors(name,allow_private,check_type,check_interval,expected_status,check_path,check_url,check_match) VALUES(?,?,?,?,?,?,?,?)',
        );
        const insertCard = sqlite.prepare(
          'INSERT INTO services(id,url,category,description,icon,position,open_target,alias) VALUES(?,?,?,?,?,?,?,?)',
        );
        const queue = parsed.document.groups.flatMap((group) =>
          group.services.map((service) => ({ group: group.name, service })),
        );
        let created = 0;
        const columnsOf = new Map(
          parsed.document.groups.map((group) => [group.name, group.columns ?? null]),
        );
        for (const group of plan.groups)
          ensureGroup(
            group.name,
            columnsOf.get(group.name) ?? null,
            options.pageId ?? (group.page ? pageIds.get(nameKey(group.page)) : undefined),
          );
        queue.forEach(({ group, service }, index) => {
          if (plan.services[index].status !== 'new') return;
          const valid = validateService({
            ...service,
            icon: icons.fromFile(service.icon) ?? '',
            category: group,
            allowPrivate:
              options.grantPrivate === true || (options.keepPrivate && service.allowPrivate),
          });
          const monitor = insertMonitor.run(
            valid.name,
            valid.allowPrivate ? 1 : 0,
            valid.checkType ?? 'http',
            valid.checkInterval ?? null,
            valid.expectedStatus ?? null,
            valid.checkPath ?? null,
            valid.checkUrl ?? null,
            valid.checkMatch ?? null,
          );
          insertCard.run(
            Number(monitor.lastInsertRowid),
            valid.url,
            valid.category,
            valid.description,
            valid.icon ?? '',
            nextServicePosition(valid.category),
            valid.openTarget ?? 'new-tab',
            plan.services[index].alias ?? null,
          );
          if (service.pinned)
            createServiceAttention(sqlite).setPinned(Number(monitor.lastInsertRowid), true);
          if (service.links?.length)
            writeLinks(
              Number(monitor.lastInsertRowid),
              service.links.map((link) => ({
                url: link.url,
                name: link.name,
                openTarget: link.openTarget ?? null,
                typeId: link.type ? ensureType(link.type.name, link.type.color) : null,
              })),
            );
          created += 1;
        });
        // The file replaces the untouched Summary of a page it describes.
        for (const pageId of summary.replace) widgetStore.removeSummary(pageId);
        const widgetIds = new Map<number, number>();
        let widgetsCreated = 0;
        /** A widget the plan promised but the page cannot take: say so instead of dropping it. */
        const omit = (index: number, code: 'widget-limit' | 'widget-page-limit') => {
          const planned = plan.widgets[index];
          if (planned) planned.status = 'skipped';
          plan.summary.newWidgets -= 1;
          plan.summary.warnings += 1;
          plan.issues.push({ path: `widgets[${index}]`, code, severity: 'warning' });
        };
        for (const [index, widget] of (parsed.document.widgets ?? []).entries()) {
          if (plan.widgets[index]?.status !== 'new') continue;
          const pageId = options.pageId ?? pageIds.get(nameKey(widget.page));
          if (!pageId) {
            omit(index, 'widget-page-limit');
            continue;
          }
          // Pages of the file that fall back to another one do not double its Summary.
          const { type } = widget;
          if (
            isSummaryWidgetType(type) &&
            !pageIds.has(nameKey(widget.page)) &&
            summaryKeysOf(pageId, '').includes(summaryWidgetKey('', { ...widget, type }))
          ) {
            // A repeat of what the page already shows, not an omission.
            const repeated = plan.widgets[index];
            if (repeated) repeated.status = 'skipped';
            plan.summary.newWidgets -= 1;
            continue;
          }
          // The plan budgets every page, so this only guards against a change since the plan.
          if (!widgetStore.hasRoom(pageId)) {
            omit(index, 'widget-limit');
            continue;
          }
          const widgetId = widgetStore.insert({
            pageId,
            type: widget.type,
            name: widget.name,
            config: widget.config,
            connectionId: null,
            size: widget.size ?? 'normal',
          });
          const ref = parsed.document.widgetRefs?.[index];
          if (ref !== undefined) widgetIds.set(ref, widgetId);
          widgetsCreated += 1;
        }
        let layoutsApplied = 0;
        for (const layout of parsed.document.summaryLayouts ?? []) {
          const pageId =
            options.pageId === undefined ? pageIds.get(nameKey(layout.page)) : undefined;
          // Importing never rearranges a Summary someone has already changed.
          if (!pageId || summary.touched.has(pageId)) continue;
          const local = <T>(items: PortableSummaryItem[] | undefined) =>
            items?.flatMap(({ widget, ...rest }) => {
              const widgetId = widgetIds.get(widget);
              // The widget must have been created on this very page.
              const here =
                widgetId !== undefined &&
                sqlite
                  .prepare('SELECT 1 FROM page_widgets WHERE id=? AND page_id=?')
                  .get(widgetId, pageId);
              return here ? [{ ...rest, widgetId } as T] : [];
            }) ?? null;
          createSummaryLayouts(sqlite).write(pageId, {
            desktop: local<SummaryDesktopItem>(layout.desktop),
            phone: local<SummaryPhoneItem>(layout.phone),
          });
          layoutsApplied += 1;
        }
        const heartbeatsCreated = heartbeatTransfer.import(
          parsed.document.heartbeats ?? [],
          plan.heartbeats ?? [],
          Date.now(),
        );
        // Pages and groups change what a preview shows as much as cards do.
        const structure =
          orderedPages().length > existingPages.length || selectGroups().length > groupsBefore;
        if (created || widgetsCreated || layoutsApplied || heartbeatsCreated || structure)
          bumpVersion();
        return { status: 'applied' as const, plan, created, widgetsCreated, heartbeatsCreated };
      });
    },
  };
}

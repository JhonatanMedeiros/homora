import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { summaryLayoutItems, summaryLayouts, syncDatabase } from '@homora/db';
import { resolveWidget } from '@homora/integrations';
import {
  parseSummaryLayout,
  SUMMARY_MAX_ITEMS,
  type StoredSummaryLayout,
  type SummaryDesktopItem,
  type SummaryLayout,
  type SummaryPhoneItem,
} from '@homora/shared';
import { summaryPlacement } from '@homora/widgets';
import { createPageWidgetStore } from './page-widget-store.js';
import { checkPageWidget, type PageWidgetValue } from './page-widget-validation.js';

type Failure =
  | 'page-not-found'
  | 'invalid-summary-layout'
  | 'summary-layout-conflict'
  | 'widget-limit';
export type SummarySaveResult =
  | { ok: true; layout: StoredSummaryLayout }
  | { ok: false; code: Failure };

export type SummaryEdit = {
  revision: number;
  desktop: unknown;
  phone: unknown;
  add?: ({ id: number } & Record<string, unknown>)[];
  remove?: number[];
};

/** Reads the Summary of each page and saves one edit of it at a time. */
const fail = (code: Failure) => ({ ok: false as const, code });

export function createSummaryLayouts(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  const items = () =>
    db
      .select({
        pageId: summaryLayoutItems.pageId,
        device: summaryLayoutItems.device,
        widgetId: summaryLayoutItems.widgetId,
        width: summaryLayoutItems.width,
        height: summaryLayoutItems.height,
      })
      .from(summaryLayoutItems)
      .orderBy(
        asc(summaryLayoutItems.pageId),
        asc(summaryLayoutItems.device),
        asc(summaryLayoutItems.position),
        asc(summaryLayoutItems.id),
      )
      .all();

  function list(): StoredSummaryLayout[] {
    const rows = items();
    return db
      .select({ pageId: summaryLayouts.pageId, revision: summaryLayouts.revision })
      .from(summaryLayouts)
      .orderBy(asc(summaryLayouts.pageId))
      .all()
      .map(({ pageId, revision }) => {
        const desktop: SummaryDesktopItem[] = [];
        const phone: SummaryPhoneItem[] = [];
        for (const { pageId: page, device, widgetId, width, height } of rows) {
          if (page !== pageId) continue;
          if (device === 'phone') phone.push({ widgetId });
          else if (width !== null && height !== null) desktop.push({ widgetId, width, height });
        }
        return {
          pageId,
          revision,
          desktop: desktop.length > 0 ? desktop : null,
          phone: phone.length > 0 ? phone : null,
        };
      });
  }

  /** Replaces a page's arrangement. Must run inside the caller's transaction. */
  function write(pageId: number, layout: SummaryLayout) {
    sqlite
      .prepare(
        'INSERT INTO summary_layouts(page_id,revision) VALUES(?,1) ON CONFLICT(page_id) DO UPDATE SET revision=revision+1',
      )
      .run(pageId);
    sqlite.prepare('DELETE FROM summary_layout_items WHERE page_id=?').run(pageId);
    const insert = sqlite.prepare(
      'INSERT INTO summary_layout_items(page_id,device,widget_id,position,width,height) VALUES(?,?,?,?,?,?)',
    );
    layout.desktop?.forEach((item, position) =>
      insert.run(pageId, 'desktop', item.widgetId, position, item.width, item.height),
    );
    layout.phone?.forEach((item, position) =>
      insert.run(pageId, 'phone', item.widgetId, position, null, null),
    );
  }

  const widgets = createPageWidgetStore(sqlite);

  /**
   * Applies one edit made from `revision` (0 for a page never customized) inside the caller's
   * transaction: removes widgets, creates the new ones and stores the arrangement. On failure the
   * caller rolls back, so nothing partial survives.
   */
  function apply(pageId: number, edit: SummaryEdit): SummarySaveResult {
    const layout = parseSummaryLayout({ desktop: edit.desktop, phone: edit.phone });
    const add = edit.add ?? [];
    const remove = edit.remove ?? [];
    const names = new Set(add.map((widget) => widget.id));
    if (
      !layout ||
      add.length > SUMMARY_MAX_ITEMS ||
      names.size !== add.length ||
      add.some((widget) => !Number.isInteger(widget.id) || widget.id >= 0)
    )
      return { ok: false, code: 'invalid-summary-layout' };
    {
      if (!sqlite.prepare('SELECT id FROM pages WHERE id=?').get(pageId))
        return fail('page-not-found');
      const current = db
        .select({ revision: summaryLayouts.revision })
        .from(summaryLayouts)
        .where(eq(summaryLayouts.pageId, pageId))
        .get();
      if ((current?.revision ?? 0) !== edit.revision) return fail('summary-layout-conflict');

      // Only this page's widgets go; one already deleted or moved away is left as it is.
      for (const id of remove) widgets.remove(id, pageId);

      const values: { name: number; value: PageWidgetValue }[] = [];
      for (const { id, ...body } of add) {
        const checked = checkPageWidget(sqlite, { ...body, pageId });
        if (!checked.ok) return fail('invalid-summary-layout');
        values.push({ name: id, value: checked.value });
      }
      if (values.length > 0 && !widgets.hasRoom(pageId, values.length)) return fail('widget-limit');
      const created = new Map<number, number>();
      for (const { name, value } of values) created.set(name, widgets.insert(value));

      const here = new Map(widgets.list(pageId).map((row) => [row.id, row]));
      const exists = sqlite.prepare('SELECT 1 FROM page_widgets WHERE id=?');
      let invalid = false;
      /** Entries with real ids; those of widgets that no longer exist are dropped. */
      const settle = <T extends SummaryPhoneItem>(entries: T[] | null) =>
        entries?.flatMap((entry) => {
          const id = entry.widgetId < 0 ? created.get(entry.widgetId) : entry.widgetId;
          if (id !== undefined && here.has(id)) return [{ ...entry, widgetId: id }];
          // A new widget nobody described, or one that lives on another page.
          if (id === undefined || exists.get(id)) invalid = true;
          return [];
        }) ?? null;
      const settled: SummaryLayout = {
        desktop: settle(layout.desktop),
        phone: settle(layout.phone),
      };
      const tooSmall = settled.desktop?.some((entry) => {
        const widget = here.get(entry.widgetId)!;
        const least = summaryPlacement(
          resolveWidget(widget.type),
          widget.size === 'wide' ? 'wide' : 'normal',
        );
        return entry.width < least.minWidth || entry.height < least.minHeight;
      });
      if (invalid || tooSmall) return fail('invalid-summary-layout');
      write(pageId, settled);
      sqlite.prepare('UPDATE config_version SET version=version+1 WHERE id=1').run();
    }
    return { ok: true, layout: list().find((entry) => entry.pageId === pageId)! };
  }

  /** Saves one edit in its own transaction, all or nothing. */
  function save(pageId: number, edit: SummaryEdit): SummarySaveResult {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = apply(pageId, edit);
      sqlite.exec(result.ok ? 'COMMIT' : 'ROLLBACK');
      return result;
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  return { list, save, apply, write };
}

import type { DatabaseSync } from 'node:sqlite';
import { resolveWidget } from '@homora/integrations';
import type { WidgetDefinition } from '@homora/widgets';
import { createPageWidgetStore } from './page-widget-store.js';
import { checkPageWidget } from './page-widget-validation.js';

export type PageWidgetFailure =
  | 'invalid-widget'
  | 'invalid-data'
  | 'widget-limit'
  | 'widget-version'
  | 'widget-not-found';
type Result<T> = { ok: true; value: T } | { ok: false; reason: PageWidgetFailure };
const done = <T>(value: T): Result<T> => ({ ok: true, value });
const failed = (reason: PageWidgetFailure) => ({ ok: false as const, reason });

/** Page widget storage is independent of legacy integration widget identities. */
export function createPageWidgets(
  sqlite: DatabaseSync,
  resolve: (type: string) => WidgetDefinition<unknown> | undefined = resolveWidget,
) {
  const store = createPageWidgetStore(sqlite);
  /** Every change to the widgets also changes the configuration version. */
  const transaction = <T>(work: () => T): T => {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      if (result === null) {
        sqlite.exec('ROLLBACK');
        return result;
      }
      sqlite.prepare('UPDATE config_version SET version=version+1 WHERE id=1').run();
      sqlite.exec('COMMIT');
      return result;
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  };
  const list = () =>
    store.list().map((row) => {
      let config: unknown = null;
      try {
        config = JSON.parse(row.config);
      } catch {
        // Invalid saved data stays isolated: the widget is returned with `config: null`.
      }
      return Object.assign({}, row, {
        config,
        size: row.size === 'wide' ? ('wide' as const) : ('normal' as const),
      });
    });
  /** A widget just written in this request's transaction. */
  const saved = (id: number) => {
    const row = list().find((widget) => widget.id === id);
    if (!row) throw new Error('A saved widget could not be read back.');
    return row;
  };
  return {
    list,
    create(raw: unknown) {
      const checked = checkPageWidget(sqlite, raw, resolve);
      if (!checked.ok) return failed('invalid-widget');
      if (!store.hasRoom(checked.value.pageId)) return failed('widget-limit');
      const id = transaction(() => store.insert(checked.value));
      return done(saved(id));
    },
    /** `ids` must be exactly the widgets of the page, in their new order. */
    reorder(pageId: number, ids: number[]) {
      return transaction(() => {
        const current = store.idsOf(pageId);
        if (
          ids.length !== current.length ||
          new Set(ids).size !== ids.length ||
          ids.some((id) => !current.includes(id))
        )
          return null;
        store.arrange(ids);
        return true;
      })
        ? done(list())
        : failed('invalid-data');
    },
    update(id: number | null, raw: unknown) {
      const checked = checkPageWidget(sqlite, raw, resolve);
      if (!checked.ok) return failed('invalid-widget');
      const current = id === null ? undefined : store.find(id);
      if (!current) return failed('widget-not-found');
      if (current.version !== 1) return failed('widget-version');
      const { value } = checked;
      if (current.pageId !== value.pageId && !store.pageHasRoom(value.pageId))
        return failed('widget-limit');
      transaction(() => store.update(current, value));
      return done(saved(current.id));
    },
    remove(id: number | null) {
      // oxlint-disable-next-line unicorn/prefer-array-some -- find is the store lookup, not Array#find
      if (id === null || !store.find(id)) return failed('widget-not-found');
      transaction(() => store.remove(id));
      return done(null);
    },
  };
}

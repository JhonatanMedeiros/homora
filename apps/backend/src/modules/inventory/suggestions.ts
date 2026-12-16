/** Read-only proposals from connected sources. Nothing is written until a person confirms one. */
import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import type { Suggestion, SuggestionSource } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryDismissals,
  inventorySourceLinks,
  syncDatabase,
} from '@homora/db';
import { storedSpecs } from './assets/index.js';
import type { SourceItem, SourceReading } from './source-readings.js';

const GIB = 1024 ** 3;

export const memoryValue = (bytes: number) => String(Math.round((bytes / GIB) * 10) / 10);

type Asset = typeof inventoryAssets.$inferSelect;

/** The stored records suggestions are compared with. */
function context(db: DatabaseSync) {
  const store = syncDatabase(db);
  const assets = store.select().from(inventoryAssets).where(isNull(inventoryAssets.archivedAt));
  const rows = assets.all();
  return {
    byId: new Map(
      store
        .select()
        .from(inventoryAssets)
        .all()
        .map((row) => [row.id, row]),
    ),
    equipment: rows.filter((row) => row.kind === 'equipment'),
    links: store.select().from(inventorySourceLinks).all(),
    dismissed: new Set(
      store
        .select()
        .from(inventoryDismissals)
        .all()
        .map((row) => `${row.connectionId}:${row.externalId}`),
    ),
  };
}
type Context = ReturnType<typeof context>;

function currentMemory(asset: Asset) {
  const spec = storedSpecs(asset.specs).find((item) => item.key === 'memory');
  return spec ? `${spec.value} ${spec.unit}`.trim() : null;
}

function fieldsOf(item: SourceItem, asset: Asset | undefined) {
  const fields: Suggestion['fields'] = [
    { field: 'name', current: asset?.name ?? null, proposed: item.label },
  ];
  if (item.memoryBytes !== null)
    fields.push({
      field: 'memory',
      current: asset ? currentMemory(asset) : null,
      proposed: `${memoryValue(item.memoryBytes)} GiB`,
    });
  return fields.filter((field) => field.current !== field.proposed);
}

const folded = (text: string) => text.trim().toLocaleLowerCase('en');

function suggestion(
  data: Context,
  source: SourceReading,
  item: SourceItem,
  names: ReadonlyMap<string, number>,
): Suggestion {
  const link = data.links.find(
    (held) => held.connectionId === source.connectionId && held.externalId === item.externalId,
  );
  const asset = link ? data.byId.get(link.assetId) : undefined;
  const matches = link
    ? []
    : data.equipment
        .filter((row) => folded(row.name) === folded(item.label))
        .map((row) => ({ uid: row.uid, name: row.name }));
  const status = link
    ? ('linked' as const)
    : data.dismissed.has(`${source.connectionId}:${item.externalId}`)
      ? ('dismissed' as const)
      : ('new' as const);
  const fields = fieldsOf(item, asset);
  return {
    externalId: item.externalId,
    label: item.label,
    nature: item.nature,
    state: item.state,
    status,
    asset: asset ? { uid: asset.uid, name: asset.name } : null,
    matches,
    ambiguous: !link && (matches.length > 1 || (names.get(folded(item.label)) ?? 0) > 1),
    fields,
    fingerprint: createHash('sha256')
      .update(
        JSON.stringify([
          source.connectionId,
          item.externalId,
          item.label,
          item.nature,
          item.memoryBytes,
          asset ? [asset.uid, asset.version] : null,
        ]),
      )
      .digest('hex'),
  };
}

export function describeSources(
  db: DatabaseSync,
  readings: readonly SourceReading[],
  now = Date.now(),
): SuggestionSource[] {
  const data = context(db);
  // The same name from several places is worth a second look before linking.
  const names = new Map<string, number>();
  for (const reading of readings)
    for (const item of reading.items)
      names.set(folded(item.label), (names.get(folded(item.label)) ?? 0) + 1);
  return readings.map((source) => {
    const listed = new Set(source.items.map((item) => item.externalId));
    return {
      connectionId: source.connectionId,
      name: source.name,
      provider: source.provider,
      state: source.state,
      observedAt: now,
      suggestions: source.items.map((item) => suggestion(data, source, item, names)),
      // Only a complete, non-empty answer can say that something is gone.
      missing:
        source.state === 'ok'
          ? data.links
              .filter((link) => link.connectionId === source.connectionId)
              .filter((link) => !listed.has(link.externalId))
              .flatMap((link) => {
                const asset = data.byId.get(link.assetId);
                return asset
                  ? [
                      {
                        externalId: link.externalId,
                        label: link.label,
                        asset: { uid: asset.uid, name: asset.name },
                      },
                    ]
                  : [];
              })
          : [],
    };
  });
}

export function setDismissed(
  db: DatabaseSync,
  input: { connectionId: number; externalId: string; label: string; dismissed: boolean },
) {
  const store = syncDatabase(db);
  const { connectionId, externalId, label } = input;
  if (input.dismissed)
    store
      .insert(inventoryDismissals)
      .values({ connectionId, externalId, label, dismissedAt: Date.now() })
      .onConflictDoNothing()
      .run();
  else
    store
      .delete(inventoryDismissals)
      .where(
        and(
          eq(inventoryDismissals.connectionId, connectionId),
          eq(inventoryDismissals.externalId, externalId),
        ),
      )
      .run();
}

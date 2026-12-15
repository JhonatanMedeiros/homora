/** The one write a suggestion leads to, made for exactly what the person was shown. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { assetInputSchema, type Suggestion, type SuggestionApply } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryDismissals,
  inventorySourceLinks,
  syncDatabase,
} from '@homora/db';
import type { SpecValue } from '@homora/shared';
import { atomically } from '../../core/atomically.js';
import { getAsset } from './asset-queries.js';
import { insertAsset } from './asset-writes.js';
import { storedSpecs } from './asset-views.js';
import { InventoryError } from './errors.js';
import { assetRow } from './lookups.js';
import { describeSources } from './suggestions.js';
import type { SourceReading } from './source-readings.js';

function proposed(suggestion: Suggestion, input: SuggestionApply) {
  const chosen = suggestion.fields.filter((field) => input.fields.includes(field.field));
  return {
    name: chosen.find((field) => field.field === 'name')?.proposed,
    // Shown as "<value> GiB"; stored as a value with its unit.
    memory: chosen.find((field) => field.field === 'memory')?.proposed.replace(' GiB', ''),
  };
}

function withMemory(specs: SpecValue[], value: string): SpecValue[] {
  const held = specs.find((spec) => spec.key === 'memory');
  return [
    ...specs.filter((spec) => spec.key !== 'memory'),
    { key: 'memory', label: held?.label ?? '', unit: 'GiB', value },
  ];
}

function createFrom(db: DatabaseSync, suggestion: Suggestion, input: SuggestionApply) {
  if (!input.categoryUid) throw new InventoryError('inventory-invalid');
  const values = proposed(suggestion, input);
  const created = insertAsset(
    db,
    assetInputSchema.parse({
      name: input.name ?? suggestion.label,
      categoryUid: input.categoryUid,
      specs: values.memory ? withMemory([], values.memory) : [],
    }),
  );
  return assetRow(db, created.uid);
}

/** Changes only the ticked fields; everything typed by hand stays. */
function applyTo(db: DatabaseSync, uid: string, suggestion: Suggestion, input: SuggestionApply) {
  const asset = assetRow(db, uid);
  if (asset.archivedAt !== null) throw new InventoryError('inventory-archived');
  if (asset.kind !== 'equipment') throw new InventoryError('inventory-invalid-target');
  const values = proposed(suggestion, input);
  if (values.name || values.memory)
    syncDatabase(db)
      .update(inventoryAssets)
      .set({
        ...(values.name ? { name: values.name.slice(0, 120) } : {}),
        ...(values.memory
          ? { specs: JSON.stringify(withMemory(storedSpecs(asset.specs), values.memory)) }
          : {}),
        version: asset.version + 1,
        updatedAt: Date.now(),
      })
      .where(eq(inventoryAssets.id, asset.id))
      .run();
  return asset;
}

/** The record the action writes to, after checking the action still makes sense. */
function target(db: DatabaseSync, suggestion: Suggestion, input: SuggestionApply) {
  if (input.action === 'update') {
    if (!suggestion.asset) throw new InventoryError('inventory-conflict');
    return applyTo(db, suggestion.asset.uid, suggestion, input);
  }
  // Already linked: repeating an import must not create or attach a second record.
  if (suggestion.status === 'linked') throw new InventoryError('inventory-conflict');
  if (!input.confirmPhysical) throw new InventoryError('inventory-confirmation');
  if (input.action === 'create') return createFrom(db, suggestion, input);
  if (!input.assetUid) throw new InventoryError('inventory-invalid');
  return applyTo(db, input.assetUid, suggestion, input);
}

export function applySuggestion(db: DatabaseSync, reading: SourceReading, input: SuggestionApply) {
  if (reading.state === 'offline') throw new InventoryError('inventory-source-unavailable');
  return atomically(db, () => {
    const suggestion = describeSources(db, [reading])[0]!.suggestions.find(
      (item) => item.externalId === input.externalId,
    );
    if (!suggestion || suggestion.fingerprint !== input.fingerprint)
      throw new InventoryError('inventory-suggestion-stale');
    const asset = target(db, suggestion, input);
    const store = syncDatabase(db);
    const now = Date.now();
    const seen = { label: suggestion.label, observedAt: now, approvedAt: now, staleAt: null };
    store
      .insert(inventorySourceLinks)
      .values({
        ...seen,
        assetId: asset.id,
        provider: reading.provider,
        connectionId: reading.connectionId,
        externalId: input.externalId,
      })
      .onConflictDoUpdate({
        target: [inventorySourceLinks.connectionId, inventorySourceLinks.externalId],
        set: seen,
      })
      .run();
    store
      .delete(inventoryDismissals)
      .where(
        and(
          eq(inventoryDismissals.connectionId, reading.connectionId),
          eq(inventoryDismissals.externalId, input.externalId),
        ),
      )
      .run();
    return getAsset(db, asset.uid);
  });
}
